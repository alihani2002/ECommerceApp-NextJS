// Drag & drop (and arrow-button) image ordering for admin product forms.
(function () {
    function makeSortable(grid, onChange) {
        let dragged = null;

        grid.addEventListener('dragstart', e => {
            const item = e.target.closest('.img-item');
            if (!item) return;
            dragged = item;
            item.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', '');
        });

        grid.addEventListener('dragend', () => {
            if (dragged) dragged.classList.remove('dragging');
            dragged = null;
            grid.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
            onChange();
        });

        grid.addEventListener('dragover', e => {
            if (!dragged) return;
            e.preventDefault();
            const target = e.target.closest('.img-item');
            grid.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
            if (!target || target === dragged) return;
            target.classList.add('drag-over');
            const rect = target.getBoundingClientRect();
            const after = (e.clientX - rect.left) > rect.width / 2;
            grid.insertBefore(dragged, after ? target.nextSibling : target);
        });

        grid.addEventListener('click', e => {
            const btn = e.target.closest('[data-move]');
            if (!btn) return;
            const item = btn.closest('.img-item');
            if (btn.dataset.move === 'left' && item.previousElementSibling) {
                grid.insertBefore(item, item.previousElementSibling);
            } else if (btn.dataset.move === 'right' && item.nextElementSibling) {
                grid.insertBefore(item.nextElementSibling, item);
            }
            onChange();
        });
    }

    function renumber(grid) {
        grid.querySelectorAll('.img-item').forEach((item, i) => {
            const input = item.querySelector('.img-order-input');
            if (input) input.value = i;
            const badge = item.querySelector('.img-order-badge');
            if (badge) badge.textContent = i === 0 ? 'Main' : i + 1;
            badge && badge.classList.toggle('bg-success', i === 0);
            badge && badge.classList.toggle('bg-dark', i !== 0);
        });
    }

    // Existing images (Edit page): reorder updates hidden imageOrders[id] inputs.
    window.initExistingImageSort = function (gridId) {
        const grid = document.getElementById(gridId);
        if (!grid) return;
        makeSortable(grid, () => renumber(grid));
        grid.addEventListener('change', e => {
            if (e.target.matches('.img-remove')) {
                e.target.closest('.img-item').classList.toggle('removed', e.target.checked);
            }
        });
        renumber(grid);
    };

    // New uploads: preview + reorder, then rewrite the file input via DataTransfer.
    window.initNewImageSort = function (inputId, gridId) {
        const input = document.getElementById(inputId);
        const grid = document.getElementById(gridId);
        if (!input || !grid) return;
        let files = [];

        function sync() {
            const dt = new DataTransfer();
            grid.querySelectorAll('.img-item').forEach(item => dt.items.add(files[+item.dataset.idx]));
            input.files = dt.files;
            renumber(grid);
        }

        input.addEventListener('change', () => {
            files = Array.from(input.files);
            grid.innerHTML = '';
            files.forEach((f, i) => {
                const el = document.createElement('div');
                el.className = 'img-item';
                el.draggable = true;
                el.dataset.idx = i;
                el.innerHTML =
                    '<span class="img-order-badge badge"></span>' +
                    '<img alt="" />' +
                    '<div class="img-actions">' +
                    '<button type="button" class="btn btn-light btn-sm" data-move="left" title="Move left"><i class="bi bi-chevron-left"></i></button>' +
                    '<button type="button" class="btn btn-light btn-sm" data-move="right" title="Move right"><i class="bi bi-chevron-right"></i></button>' +
                    '</div>';
                el.querySelector('img').src = URL.createObjectURL(f);
                grid.appendChild(el);
            });
            renumber(grid);
        });

        makeSortable(grid, sync);
    };
})();
