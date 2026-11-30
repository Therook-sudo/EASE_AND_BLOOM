import React from 'react';

/**
 * The December Challenge banner from Figma (node 515:525): pink card with the
 * swirl background, the heading and the gift. Everything is placed in
 * percentages of the 358 x 132 design, so it scales with the screen width.
 */
const ART = '/challenge-banner';

// [file, top, right, bottom, left] as in the design
const PIECES: Array<[number, string, string, string, string]> = [
  [1, '32.85%', '0.03%', '-15.59%', '80.73%'],
  [2, '36.52%', '5.51%', '-8.15%', '87.07%'],
  [3, '32.85%', '19.27%', '-15.59%', '61.49%'],
  [4, '36.52%', '25.61%', '-8.15%', '66.97%'],
  [5, '15.62%', '-1.68%', '57.03%', '60.34%'],
  [6, '29.29%', '18.99%', '38.46%', '60.34%'],
  [7, '29.29%', '-1.68%', '38.46%', '81.01%'],
  [8, '33.57%', '25.86%', '43.79%', '66.8%'],
  [9, '33.64%', '4.89%', '43.71%', '87.77%'],
  [10, '19.14%', '7.4%', '61.73%', '66.8%'],
  [11, '19.14%', '4.79%', '61.73%', '69.4%'],
  [12, '6.94%', '3.9%', '68.11%', '81.69%'],
  [13, '21.38%', '4.2%', '67.25%', '83.26%'],
  [14, '7.95%', '18.53%', '67.11%', '67.07%'],
  [15, '22.39%', '20.1%', '66.24%', '67.36%'],
];

// The bow's knot: two pieces tilted 2 degrees
const TILTED: Array<[number, string, string, string, string, string, string]> = [
  [16, '21.26%', '15.27%', '67.7%', '76.95%', 'hypot(98.2923cqw, -6.55879cqh)', 'hypot(1.70766cqw, 93.4412cqh)'],
  [17, '27.24%', '15.16%', '65.11%', '76.99%', 'hypot(98.8649cqw, -9.60155cqh)', 'hypot(1.13509cqw, 90.3985cqh)'],
];

export function ChallengeBanner() {
  return (
    <div className="relative w-full overflow-hidden rounded-[8px] bg-[#FFF0FA]" style={{ aspectRatio: '358 / 132' }}>
      {/* Swirl background */}
      <img
        src={`${ART}/part-0.svg`}
        alt=""
        aria-hidden
        className="absolute block max-w-none"
        style={{ top: '-57.58%', right: 0, bottom: '-113.64%', left: 0, width: '100%', height: '271.22%' }}
      />

      {/* Gift */}
      <div aria-hidden>
        {PIECES.map(([n, top, right, bottom, left]) => (
          <img
            key={n}
            src={`${ART}/part-${n}.svg`}
            alt=""
            className="absolute block max-w-none"
            style={{ top, right, bottom, left }}
          />
        ))}
        {TILTED.map(([n, top, right, bottom, left, w, h]) => (
          <div
            key={n}
            className="absolute flex items-center justify-center"
            style={{ top, right, bottom, left, containerType: 'size' }}
          >
            <img src={`${ART}/part-${n}.svg`} alt="" className="block max-w-none flex-none -rotate-2" style={{ width: w, height: h }} />
          </div>
        ))}
      </div>

      {/* Heading */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 [word-break:break-word]">
        <h1
          className="max-w-[247px] font-extrabold text-[28px] leading-[24px] text-[#5B103F]"
          style={{ fontFamily: 'var(--font-challenge-heading)', fontVariationSettings: '"opsz" 96' }}
        >
          December Challenge!
        </h1>
        <p
          className="max-w-[138px] text-[14px] font-normal leading-normal text-[#330821]"
          style={{ fontFamily: 'var(--font-challenge-body)' }}
        >
          One little task a day, 1st - 25th Dec.
        </p>
      </div>
    </div>
  );
}
