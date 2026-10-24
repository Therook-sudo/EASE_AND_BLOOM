const fs = require('fs');
const path = require('path');

const publicLogoDir = path.join(__dirname, '..', 'apps', 'web', 'public', 'logo');
const publicDir = path.join(__dirname, '..', 'apps', 'web', 'public');
const iconsDir = path.join(publicDir, 'icons');

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

const coloredSvgRaw = fs.readFileSync(path.join(publicLogoDir, 'Ease and Bloom Logo Colored.svg'), 'utf8');
const whiteSvgRaw = fs.readFileSync(path.join(publicLogoDir, 'Ease and Bloom Logo White.svg'), 'utf8');
const blackSvgRaw = fs.readFileSync(path.join(publicLogoDir, 'Ease and Bloom Logo Black.svg'), 'utf8');

// 1. Full logos with tight viewBox (500 830 990 380)
const fullColored = coloredSvgRaw
  .replace('viewBox="0 0 2000 2000"', 'viewBox="500 830 990 380"')
  .replace('width="2000" height="2000"', 'width="990" height="380"');

const fullWhite = whiteSvgRaw
  .replace('viewBox="0 0 2000 2000"', 'viewBox="500 830 990 380"')
  .replace('width="2000" height="2000"', 'width="990" height="380"');

const fullBlack = blackSvgRaw
  .replace('viewBox="0 0 2000 2000"', 'viewBox="500 830 990 380"')
  .replace('width="2000" height="2000"', 'width="990" height="380"');

fs.writeFileSync(path.join(publicLogoDir, 'logo-colored.svg'), fullColored);
fs.writeFileSync(path.join(publicLogoDir, 'logo-white.svg'), fullWhite);
fs.writeFileSync(path.join(publicLogoDir, 'logo-black.svg'), fullBlack);

// Also copy full logos to convenient root public paths
fs.writeFileSync(path.join(publicDir, 'logo.svg'), fullColored);
fs.writeFileSync(path.join(publicDir, 'logo-dark.svg'), fullWhite);

// 2. Flower Emblem (Icon) for Favicon and Avatars
// Extract path 1 from colored
const flowerPathMatch = coloredSvgRaw.match(/<path d="M564\.982[^>]+>/);
if (flowerPathMatch) {
  const flowerSvg = `<svg width="320" height="320" viewBox="490 835 320 320" fill="none" xmlns="http://www.w3.org/2000/svg">\n${flowerPathMatch[0]}\n</svg>`;
  fs.writeFileSync(path.join(publicLogoDir, 'logo-flower.svg'), flowerSvg);
  fs.writeFileSync(path.join(publicDir, 'favicon.svg'), flowerSvg);
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), flowerSvg);
}

// Also copy PNGs to clean names without spaces
fs.copyFileSync(
  path.join(publicLogoDir, 'Ease and Bloom Colored.png'),
  path.join(publicLogoDir, 'logo-colored.png')
);
fs.copyFileSync(
  path.join(publicLogoDir, 'Ease and Bloom Logo White.png'),
  path.join(publicLogoDir, 'logo-white.png')
);
fs.copyFileSync(
  path.join(publicLogoDir, 'Ease and Bloom Logo Black.png'),
  path.join(publicLogoDir, 'logo-black.png')
);
fs.copyFileSync(
  path.join(publicLogoDir, 'Ease and Bloom Colored.png'),
  path.join(publicDir, 'logo.png')
);
fs.copyFileSync(
  path.join(publicLogoDir, 'Ease and Bloom Logo White.png'),
  path.join(publicDir, 'logo-dark.png')
);

console.log('✅ Logos & SVG icons successfully created!');
