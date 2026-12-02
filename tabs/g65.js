import { getAll, put, del, genId, STORES } from '../db.js';
import { naturalCompare, escapeHtml, fmt, parseNum } from '../utils.js';

export async function renderG65(container) {
  let viewMode = 'list'; // 'list', 'view', 'edit'
  let currentProgram = null;
  let editorParams = []; // временный массив для редактирования параметров

  async function render() {
    const allPrograms = await getAll(STORES.G65);
    const programs = allPrograms.sort((a, b) => naturalCompare(a.code, b.code));

    if (viewMode === 'list') {
      container.innerHTML = `
        <button class="btn primary full" id="btn-add">+ Добавить программу</button>
        <div class="list-container">
          ${programs.length === 0 ? '<div class="list-empty">Нет программ</div>' : ''}
          ${programs.map(p => `
            <a href="#" class="list-item" data-id="${p.id}">
              <span><strong>${escapeHtml(p.code)}</strong> — ${escapeHtml(p.title)}</span>
            </a>
          `).join('')}
        </div>
      `;

      container.querySelector('#btn-add').onclick = () => {
        currentProgram = { parameters: [], outputTemplate: '' };
        editorParams = [];
        viewMode = 'edit';
        render();
      };

      container.querySelectorAll('.list-item').forEach(el => {
        el.onclick = (e) => {
          e.preventDefault();
          currentProgram = programs.find(p => p.id === el.dataset.id);
          viewMode = 'view';
          render();
        };
      });
    } 
    
    else if (viewMode === 'view') {
      container.innerHTML = `
        <button class="btn" id="btn-back">← Назад к списку</button>
        <div class="card">
          <h2><strong>${escapeHtml(currentProgram.code)}</strong><br><span style="font-size: 16px; color: var(--text-muted);">${escapeHtml(currentProgram.title)}</span></h2>
          
          ${currentProgram.imageData ? `<img src="${currentProgram.imageData}" class="program-image" alt="Схема">` : ''}
          
          <div class="description">${escapeHtml(currentProgram.description || '')}</div>

          <div id="params-form">
            ${(currentProgram.parameters || []).map(p => `
              <div class="param-field">
                <label>${escapeHtml(p.key)} — ${escapeHtml(p.label)} ${p.required ? '<span style="color:var(--danger)">*</span>' : ''}</label>
                <input type="text" inputmode="decimal" class="param-input" data-key="${p.key}" placeholder="Введите значение">
                ${!p.required && p.defaultNote ? `<span class="hint">Необязательно. ${escapeHtml(p.defaultNote)}</span>` : ''}
              </div>
            `).join('')}
          </div>

          <button class="btn primary full" id="btn-generate" style="margin-top: 16px;">Сгенерировать код</button>
          <div id="result-area"></div>

          <div class="btn-group" style="margin-top: 24px;">
            <button class="btn" id="btn-edit">✎ Редактировать</button>
            <button class="btn danger" id="btn-delete">🗑 Удалить</button>
          </div>
        </div>
      `;

      container.querySelector('#btn-back').onclick = () => { viewMode = 'list'; render(); };
      container.querySelector('#btn-delete').onclick = async () => {
        if (confirm(`Удалить программу «${currentProgram.code}»?`)) {
          await del(STORES.G65, currentProgram.id);
          viewMode = 'list';
          render();
        }
      };
      container.querySelector('#btn-edit').onclick = () => {
        editorParams = JSON.parse(JSON.stringify(currentProgram.parameters || []));
        viewMode = 'edit';
        render();
      };

      container.querySelector('#btn-generate').onclick = () => {
        const inputs = container.querySelectorAll('.param-input');
        const values = {};
        let hasError = false;

        inputs.forEach(inp => {
          const key = inp.dataset.key;
          const val = inp.value.trim();
          const pDef = currentProgram.parameters.find(p => p.key === key);
          if (pDef.required && val === '') {
            hasError = true;
            inp.style.borderColor = 'var(--danger)';
          } else {
            inp.style.borderColor = 'var(--border)';
            values[key] = val;
          }
        });

        if (hasError) {
          alert('Заполните все обязательные поля (отмечены *)');
          return;
        }

        // Генерация
        let code = currentProgram.outputTemplate || '';
        const notes = [];

        currentProgram.parameters.forEach(p => {
          const val = values[p.key];
          const isFilled = val !== undefined && val !== '';
          
          if (isFilled) {
            const num = parseNum(val);
            const finalVal = isFinite(num) ? fmt(num) : val; // Форматируем до 4 знаков, убираем нули
            code = code.replaceAll(`{${p.key}}`, finalVal);
          } else {
            // Если пусто, удаляем плейсхолдер и предшествующую букву (например, Q{Q})
            const regex = new RegExp(`([A-Za-z]?)\\{${p.key}\\}`, 'g');
            code = code.replace(regex, '');
            
            if (!p.required && p.defaultNote) {
              notes.push(`${p.defaultNote}`);
            }
          }
        });

        // Убираем возможные пустые пробелы на месте удаленных параметров
        code = code.replace(/ +/g, ' ').replace(/ \n/g, '\n').replace(/\n /g, '\n');

        const resArea = container.querySelector('#result-area');
        resArea.innerHTML = `
          <div class="gcode-output">${escapeHtml(code)}</div>
          ${notes.length ? `<div class="gcode-notes">${notes.map(n => `• ${escapeHtml(n)}`).join('<br>')}</div>` : ''}
          <button class="btn primary full" id="btn-copy">📋 Копировать код</button>
        `;

        resArea.querySelector('#btn-copy').onclick = () => {
          navigator.clipboard.writeText(code).then(() => {
            const btn = resArea.querySelector('#btn-copy');
            const old = btn.textContent;
            btn.textContent = '✅ Скопировано!';
            setTimeout(() => btn.textContent = old, 2000);
          }).catch(() => alert('Не удалось скопировать'));
        };
      };
    } 
    
    else if (viewMode === 'edit') {
      const isNew = !currentProgram.id;
      container.innerHTML = `
        <button class="btn" id="btn-cancel">← Отмена</button>
        <div class="card">
          <h2>${isNew ? 'Новая программа' : 'Редактирование'}</h2>
          
          <label>Код (например, P8001)</label>
          <input type="text" id="inp-code" value="${escapeHtml(currentProgram.code || '')}" placeholder="P....">
          
          <label>Название (например, Фрезеровка по плоскости)</label>
          <input type="text" id="inp-title" value="${escapeHtml(currentProgram.title || '')}" placeholder="Название программы">
          
          <label>Описание</label>
          <textarea id="inp-desc" placeholder="Описание работы цикла...">${escapeHtml(currentProgram.description || '')}</textarea>
          
          <label>Картинка-схема (опционально)</label>
          ${currentProgram.imageData ? `<img src="${currentProgram.imageData}" class="program-image" style="max-height: 150px; object-fit: contain;">` : ''}
          <input type="file" id="inp-image" accept="image/*" style="background: none; border: none; padding: 0;">
          ${currentProgram.imageData ? `<button class="btn danger" id="btn-del-image" style="margin-top: 8px; padding: 6px; font-size: 12px;">Удалить картинку</button>` : ''}

          <hr style="border-color: var(--border); margin: 24px 0;">
          
          <h3 style="margin-bottom: 12px;">Параметры</h3>
          <div id="params-list"></div>
          <button class="btn" id="btn-add-param" style="margin-bottom: 16px;">+ Добавить параметр</button>

          <hr style="border-color: var(--border); margin: 24px 0;">

          <label>Шаблон G-кода</label>
          <span class="hint" style="margin-bottom: 8px;">Используйте {X}, {Y} для вставки значений. Буква перед скобкой (например, X{X}) удалится, если поле не заполнено.</span>
          <textarea id="inp-template" placeholder="G0X{X}Y{Y};\nG65P8001I{I}J{J}Q{Q};" style="min-height: 120px; font-family: monospace;">${escapeHtml(currentProgram.outputTemplate || '')}</textarea>

          <button class="btn primary full" id="btn-save" style="margin-top: 16px;">Сохранить</button>
        </div>
      `;

      // Обработка картинки
      container.querySelector('#inp-image').onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => { currentProgram.imageData = ev.target.result; render(); };
        reader.readAsDataURL(file);
      };
      if (currentProgram.imageData) {
        container.querySelector('#btn-del-image').onclick = () => { currentProgram.imageData = null; render(); };
      }

      // Рендер параметров
      const renderParams = () => {
        const pl = container.querySelector('#params-list');
        pl.innerHTML = editorParams.map((p, idx) => `
          <div class="param-editor-row">
            <input type="text" placeholder="Ключ (X)" value="${escapeHtml(p.key)}" data-idx="${idx}" data-field="key" style="max-width: 60px; text-align: center;">
            <input type="text" placeholder="Название (Начало X)" value="${escapeHtml(p.label)}" data-idx="${idx}" data-field="label">
            <button class="btn-del" data-idx="${idx}">✕</button>
            <div class="checkbox-wrap">
              <input type="checkbox" id="chk-req-${idx}" data-idx="${idx}" data-field="required" ${p.required ? 'checked' : ''}>
              <label for="chk-req-${idx}">Обязательный</label>
            </div>
            ${!p.required ? `
            <input type="text" placeholder="Примечание, если пусто (напр. по умолчанию 25)" value="${escapeHtml(p.defaultNote || '')}" data-idx="${idx}" data-field="defaultNote" style="width: 100%; margin-top: 4px;">
            ` : ''}
          </div>
        `).join('');

        pl.querySelectorAll('input[type="text"]').forEach(inp => {
          inp.oninput = (e) => {
            const idx = e.target.dataset.idx;
            const field = e.target.dataset.field;
            editorParams[idx][field] = e.target.value;
            if (field === 'key') {
              // Не перерисовываем сразу, чтобы не терять фокус, просто сохраняем
            }
          };
        });
        
        pl.querySelectorAll('input[type="checkbox"]').forEach(chk => {
          chk.onchange = (e) => {
            const idx = e.target.dataset.idx;
            editorParams[idx].required = e.target.checked;
            renderParams(); // Перерисовываем, чтобы показать/скрыть поле примечания
          };
        });

        pl.querySelectorAll('.btn-del').forEach(btn => {
          btn.onclick = (e) => {
            editorParams.splice(e.target.dataset.idx, 1);
            renderParams();
          };
        });
      };
      renderParams();

      container.querySelector('#btn-add-param').onclick = () => {
        editorParams.push({ key: '', label: '', required: false, defaultNote: '' });
        renderParams();
      };

      container.querySelector('#btn-cancel').onclick = () => {
        viewMode = isNew ? 'list' : 'view';
        render();
      };

      container.querySelector('#btn-save').onclick = async () => {
        const code = container.querySelector('#inp-code').value.trim();
        const title = container.querySelector('#inp-title').value.trim();
        const desc = container.querySelector('#inp-desc').value.trim();
        const template = container.querySelector('#inp-template').value;

        if (!code || !title) return alert('Код и Название обязательны');
        if (editorParams.some(p => !p.key)) return alert('У всех параметров должен быть указан Ключ (латинская буква)');

        const toSave = {
          ...currentProgram,
          id: currentProgram.id || genId(),
          code,
          title,
          description: desc,
          outputTemplate: template,
          parameters: editorParams,
          updatedAt: new Date().toISOString()
        };

        await put(STORES.G65, toSave);
        currentProgram = toSave;
        viewMode = 'view';
        render();
      };
    }
  }

  await render();
            }
