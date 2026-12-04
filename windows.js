const api = window.snipd;
document.getElementById('cancel').onclick = api.cancel;
window.addEventListener('keydown', event => { if (event.key === 'Escape') api.cancel(); });
api.windows().then(items => {
  for (const item of items) {
    const button = document.createElement('button');
    const picture = new Image();
    picture.src = item.image;
    picture.alt = '';
    const label = document.createElement('span');
    label.textContent = item.name;
    button.append(picture, label);
    button.onclick = () => api.selectWindow(item.index);
    document.getElementById('windows').append(button);
  }
  api.ready();
}).catch(api.cancel);
