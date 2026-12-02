import { getAll, put, del, genId, STORES } from '../db.js';
import { naturalCompare, escapeHtml } from '../utils.js';

export async function renderGcodes(container) {
  let viewMode = 'list'; // 'list', 'view', 'edit'
  let currentItem = null;

  async function render() {
    const allItems = await getAll(STORES.GCODES);
    const items = allItems.sort((a, b) => naturalCompare(a.name, b.name));

    if (viewMode === 'list') {
      container.innerHTML = `
        <button class="btn primary full" id="btn-add">+ Добавить запись</button>
        <div class="list-container">
          ${items.length === 0 ? '<div class="list-empty">Нет записей</div>' : ''}
          ${items.map(item => `<a href="#" class="list-item" data-id="${item.id}"><span>${escapeHtml(item.name)}</span></a>`).join('')}
        </div>
      `;

      container.querySelector('#btn-add').onclick = () => { viewMode = 'edit'; currentItem = {}; render(); };
      container.querySelectorAll('.list-item').forEach(el => {
        el.onclick = (e) => { e.preventDefault(); currentItem = items.find(i => i.id === el.dataset.id); viewMode = 'view'; render(); };
      });
    } 
    else if (viewMode === 'view') {
      container.innerHTML = `
        <button class="btn" id="btn-back">← Назад к списку</button>
        <div class="card">
          <h2>${escapeHtml(currentItem.name)}</h2>
          <div class="description">${escapeHtml(currentItem.description || 'Нет описания')}</div>
          <div class="btn-group">
            <button class="btn" id="btn-edit">✎ Редактировать</button>
            <button class="btn danger" id="btn-delete">🗑 Удалить</button>
          </div>
        </div>
      `;

      container.querySelector('#btn-back').onclick = () => { viewMode = 'list'; render(); };
      container.querySelector('#btn-edit').onclick = () => { viewMode = 'edit'; render(); };
      
      container.querySelector('#btn-delete').onclick = async () => {
        if (confirm(`Удалить «${currentItem.name}»?`)) {
          await del(STORES.GCODES, currentItem.id);
          viewMode = 'list';
          render();
        }
      };
    } 
    else if (viewMode === 'edit') {
      const isNew = !currentItem.id;
      container.innerHTML = `
        <button class="btn" id="btn-cancel">← Отмена</button>
        <div class="card">
          <h2>${isNew ? 'Новая запись' : 'Редактирование'}</h2>
          <label>Название</label>
          <input type="text" id="inp-name" value="${escapeHtml(currentItem.name || '')}" placeholder="Например: G01">
          <label>Описание</label>
          <textarea id="inp-desc" placeholder="Введите многострочное описание...">${escapeHtml(currentItem.description || '')}</textarea>
          <button class="btn primary full" id="btn-save">Сохранить</button>
        </div>
      `;

      container.querySelector('#btn-cancel').onclick = () => { viewMode = isNew ? 'list' : 'view'; render(); };
      container.querySelector('#btn-save').onclick = async () => {
        const name = container.querySelector('#inp-name').value.trim();
        const description = container.querySelector('#inp-desc').value.trim();
        if (!name) return alert('Введите название');
        
        const itemToSave = { 
          ...currentItem, 
          id: currentItem.id || genId(), 
          name, 
          description, 
          updatedAt: new Date().toISOString() 
        };
        await put(STORES.GCODES, itemToSave);
        currentItem = itemToSave;
        viewMode = 'view';
        render();
      };
    }
  }

  await render();
}
