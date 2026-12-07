const api = window.snipd;
const list = document.getElementById('windows');
const status = document.getElementById('window-status');
document.getElementById('cancel').onclick = api.cancel;
window.addEventListener('keydown', event => { if (event.key === 'Escape') api.cancel(); });

api.windows().then(items => {
  status.textContent = items.length ? '' : 'No capturable windows found.';
  for (const { name, index } of items) {
    const button = document.createElement('button');
    button.textContent = name;
    button.title = name;
    button.onclick = () => api.selectWindow(index);
    list.append(button);
  }
  list.firstElementChild?.focus();
  return api.ready();
}).catch(error => { status.textContent = error.message; api.ready(); });
