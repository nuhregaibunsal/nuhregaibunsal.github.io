// The five pictures were made with the functions in the repository, on the photo that comes with it.
const shot = (title, note, picture) => ({ title, picture, window: [0.13, 0.46, 2.44, 1.838], ink(pen) { pen.text(note, 0.13, 2.52, 0.105, { tone: 0.75 }); } });

export default [
  shot('Photo', '515 by 388 pixels', '/plates/reader-photo.webp'),
  shot('Gray and blurred', 'Gaussian, 5 by 5', '/plates/reader-blur.webp'),
  shot('Canny edges', 'Thresholds 30 and 200', '/plates/reader-edges.webp'),
  shot('One contour', 'Out of the 50 largest', '/plates/reader-contour.webp'),
  {
    title: 'EasyOCR', picture: '/plates/reader-crop.webp', window: [0.13, 0.6, 2.44, 0.545],
    ink(pen) { pen.text('34FRK052', 0.13, 1.86, 0.44, { font: 'Besley', weight: 520 }).text('The only part that gets read', 0.13, 2.52, 0.105, { tone: 0.75 }); },
  },
];
