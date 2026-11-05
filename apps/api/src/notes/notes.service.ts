import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProposeNoteDto } from './dto/propose-note.dto';
import { RateNoteDto } from './dto/rate-note.dto';
import { NoteStatus } from '@prisma/client';

@Injectable()
export class NotesService {
  constructor(private prisma: PrismaService) {}

  async proposeNote(authorId: string, dto: ProposeNoteDto) {
    const post = await this.prisma.post.findUnique({
      where: { id: dto.postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const note = await this.prisma.communityNote.create({
      data: {
        postId: dto.postId,
        authorId,
        summary: dto.summary,
        sourceUrl: dto.sourceUrl,
        classification: dto.classification,
        status: NoteStatus.NEEDS_MORE_RATINGS,
        helpfulScore: 0.0,
      },
      include: {
        author: {
          select: {
            id: true,
            profile: true,
          },
        },
        ratings: true,
      },
    });

    return this.formatNote(note, authorId);
  }

  async getNotesForPost(postId: string, currentUserId?: string) {
    const notes = await this.prisma.communityNote.findMany({
      where: { postId },
      include: {
        author: {
          select: {
            id: true,
            profile: true,
          },
        },
        ratings: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return notes.map((n) => this.formatNote(n, currentUserId));
  }

  async getReviewQueue(currentUserId?: string) {
    const notes = await this.prisma.communityNote.findMany({
      where: {
        status: NoteStatus.NEEDS_MORE_RATINGS,
      },
      include: {
        author: {
          select: {
            id: true,
            profile: true,
          },
        },
        post: {
          select: {
            id: true,
            content: true,
            isAnonymous: true,
            author: {
              select: {
                profile: true,
              },
            },
          },
        },
        ratings: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return notes.map((n) => {
      const formatted = this.formatNote(n, currentUserId);
      return {
        ...formatted,
        post: {
          id: n.post.id,
          content: n.post.content,
          isAnonymous: n.post.isAnonymous,
          authorDisplayName: n.post.isAnonymous
            ? 'Anonymous Sister'
            : n.post.author?.profile?.displayName || 'Sister',
        },
      };
    });
  }

  async rateNote(noteId: string, raterId: string, dto: RateNoteDto) {
    const note = await this.prisma.communityNote.findUnique({
      where: { id: noteId },
    });

    if (!note) {
      throw new NotFoundException('Community Note not found');
    }

    // Upsert the user's rating
    await this.prisma.communityNoteRating.upsert({
      where: {
        noteId_raterId: {
          noteId,
          raterId,
        },
      },
      update: {
        rating: dto.rating,
        reasons: dto.reasons,
      },
      create: {
        noteId,
        raterId,
        rating: dto.rating,
        reasons: dto.reasons,
      },
    });

    // Re-evaluate consensus status
    const allRatings = await this.prisma.communityNoteRating.findMany({
      where: { noteId },
    });

    const total = allRatings.length;
    const helpfulCount = allRatings.filter((r) => r.rating === 'HELPFUL').length;
    const somewhatCount = allRatings.filter((r) => r.rating === 'SOMEWHAT_HELPFUL').length;
    const notHelpfulCount = allRatings.filter((r) => r.rating === 'NOT_HELPFUL').length;

    const helpfulRatio = total > 0 ? helpfulCount / total : 0;
    let newStatus: NoteStatus = NoteStatus.NEEDS_MORE_RATINGS;

    // Consensus rule: at least 3 peer reviews, >= 70% helpful
    if (total >= 3) {
      if (helpfulRatio >= 0.7) {
        newStatus = NoteStatus.CURRENTLY_RATED_HELPFUL;
      } else if (notHelpfulCount / total > 0.5) {
        newStatus = NoteStatus.NOT_HELPFUL;
      }
    }

    const updatedNote = await this.prisma.communityNote.update({
      where: { id: noteId },
      data: {
        status: newStatus,
        helpfulScore: helpfulRatio,
      },
      include: {
        author: {
          select: {
            id: true,
            profile: true,
          },
        },
        ratings: true,
      },
    });

    // Gentle notification: celebrate when a note reaches community consensus
    if (newStatus === NoteStatus.CURRENTLY_RATED_HELPFUL && note.status !== newStatus) {
      await this.prisma.notification.create({
        data: {
          recipientId: note.authorId,
          actorId: raterId,
          eventType: 'note_verified',
          entityType: 'community_note',
          entityId: noteId,
        },
      });
    }

    return this.formatNote(updatedNote, raterId);
  }

  formatNote(note: any, currentUserId?: string) {
    const ratings = note.ratings || [];
    const totalRatings = ratings.length;
    const helpfulCount = ratings.filter((r: any) => r.rating === 'HELPFUL').length;
    const somewhatCount = ratings.filter((r: any) => r.rating === 'SOMEWHAT_HELPFUL').length;
    const notHelpfulCount = ratings.filter((r: any) => r.rating === 'NOT_HELPFUL').length;

    const helpfulPercentage = totalRatings > 0 ? Math.round((helpfulCount / totalRatings) * 100) : 0;
    const somewhatPercentage = totalRatings > 0 ? Math.round((somewhatCount / totalRatings) * 100) : 0;
    const notHelpfulPercentage = totalRatings > 0 ? Math.round((notHelpfulCount / totalRatings) * 100) : 0;

    const userRatingRecord = currentUserId
      ? ratings.find((r: any) => r.raterId === currentUserId)
      : null;

    return {
      id: note.id,
      postId: note.postId,
      authorId: note.authorId,
      summary: note.summary,
      sourceUrl: note.sourceUrl,
      classification: note.classification,
      status: note.status,
      helpfulScore: Math.round(note.helpfulScore * 100),
      helpfulPercentage,
      somewhatPercentage,
      notHelpfulPercentage,
      totalRatings,
      helpfulCount,
      somewhatCount,
      notHelpfulCount,
      userRating: userRatingRecord ? userRatingRecord.rating : null,
      userReasons: userRatingRecord ? userRatingRecord.reasons : [],
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    };
  }
}
