import QR from 'qrcode';

// Draw the training post into actual PNG pixels. The reader receives only the image.
export async function samplePost(profile) {
  // Use the bundled face for identifiers, including punctuation and numerals.
  await document.fonts.load('46px "Inter Variable"');
  const cv = document.createElement('canvas');
  cv.width = 1100;
  cv.height = profile.upi ? 820 : 576;
  const ctx = cv.getContext('2d');
  function box(x, y, w, h, color, round = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, round);
    ctx.fill();
  }
  function label(s, x, y, size, color = '#15283c', weight = 500) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px Arial, sans-serif';
    ctx.fillText(s, x, y);
  }
  box(0, 0, 1100, cv.height, '#ffffff');
  box(0, 0, 1100, 83, '#142b41');
  label('SOCIAL FEED', 52, 55, 33, '#ffffff', 700);
  label('TRAINING POST', 773, 54, 30, '#8eead9', 700);
  ctx.fillStyle = '#102b43';
  ctx.font = '700 48px "Inter Variable"';
  ctx.fillText(profile.name, 52, 164);
  ctx.font = '46px "Inter Variable"';
  ctx.fillText(profile.handle, 52, 240);
  box(52, 279, 996, 2, '#d6e1ed');
  label(profile.post, 52, 363, 47, '#10243d', 700);
  label(profile.request, 52, 438, 43);
  label(profile.domain, 52, 523, 42, '#006b64', 600);
  if (profile.upi) {
    box(52, 576, 996, 210, '#f0f6fa', 18);
    label('Payment ID', 92, 658, 33, '#405770');
    ctx.fillStyle = '#003b36';
    ctx.font = '46px "Inter Variable"';
    ctx.fillText(profile.upi, 92, 735);
    const code = await QR.toCanvas(
      'upi://pay?pa=' + encodeURIComponent(profile.upi) + '&pn=DEMO&cu=INR',
      { width: 215, margin: 4 },
    );
    ctx.drawImage(code, 810, 573);
  }
  return new Promise((resolve, reject) =>
    cv.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error('Cannot render sample.'))),
      'image/png',
    ),
  );
}
