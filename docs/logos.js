const concepts = [
  ['Step Cut', 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M7 16h5v-4h5V8'],
  ['Corner Clip', 'M4 4h16v11l-5 5H4z M15 20v-5h5 M8 8h8 M8 12h4'],
  ['Cursor Cut', 'M4 10V4h6 M14 4h6v6 M4 14v6h6 M13 11l7 4-4 1-1 4z'],
  ['Offset', 'M4 4h12v12H4z M16 8h4v12H8v-4 M8 12h4V8'],
  ['Crop Marks', 'M7 3v14h14 M3 7h14v14 M11 11h2v2h-2z'],
  ['Select', 'M4 8V4h4 M16 4h4v4 M20 16v4h-4 M8 20H4v-4 M9 12h6 M12 9v6'],
  ['Floppy', 'M4 4h13l3 3v13H4z M8 4v6h8V4 M8 20v-6h8v6 M13 5v3'],
  ['Scanline', 'M4 5h16v14H4z M7 9h7 M7 12h10 M7 15h5'],
  ['Pixel S', 'M17 5H7v6h10v8H7 M4 5v4 M20 15v4'],
  ['Diagonal', 'M5 5h14v14H5z M5 19 19 5 M8 8h4 M12 16h4']
];
const plate = '#d5d2cb';
const ink = '#51419d';
function icon(path, square) {
  const backdrop = square ? `<rect width="24" height="24" fill="${plate}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true">${backdrop}<path d="${path}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter"/></svg>`;
}
for (const [i, [name, path]] of concepts.entries()) {
  const card = document.createElement('article');
  card.innerHTML = `<h2>${String(i + 1).padStart(2, '0')} · ${name}</h2>
    <div class="mark">${icon(path, false)}<b>snipd</b></div>
    <footer><span class="small">${icon(path, true)}</span><a download="snipd-${name.toLowerCase().replaceAll(' ', '-')}.svg">Download SVG</a></footer>`;
  card.querySelector('a').href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(icon(path, true));
  document.getElementById('logos').append(card);
}
