import React from 'react';

function AdminField({ id, label, wide = false, required = false, error, children }) {
  function describeControl(node) {
    return React.Children.map(node, (child) => {
      if (!React.isValidElement(child)) return child;
      const isControl = typeof child.type === 'string' && ['input', 'select', 'textarea'].includes(child.type);
      const childProps = child.props.children ? { children: describeControl(child.props.children) } : {};
      if (isControl) {
        childProps['aria-invalid'] = Boolean(error);
        childProps['aria-describedby'] = error ? `${id}-error` : child.props['aria-describedby'];
      }
      return React.cloneElement(child, childProps);
    });
  }
  return <div className={`form-field${wide ? ' form-field-wide' : ''}`}><label htmlFor={id}>{label}{required && <> <span aria-hidden="true">*</span></>}</label>{describeControl(children)}{error && <small id={`${id}-error`} className="field-error">{error}</small>}</div>;
}
function clearFieldError(errors, field) { const next = { ...errors }; delete next[field]; return next; }
function CheckField({ label, description, value, onChange }) { return <label className="check-row"><input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} /><span><strong>{label}</strong>{description && <small>{description}</small>}</span></label>; }

function ChefPicker({ chefs, selectedId, error, onSelect }) {
  const [query, setQuery] = React.useState('');
  const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLocaleLowerCase('vi');
  const filtered = chefs.filter((chef) => normalize(chef.name).includes(normalize(query.trim())));
  const selectedChef = chefs.find((chef) => chef.id === selectedId);
  return <div className="form-field form-field-wide ingredient-picker chef-picker">
    <div className="ingredient-picker__selected" role="group" aria-label="Đầu bếp phụ trách món ăn"><div className="ingredient-picker__selected-heading"><strong>Đầu bếp phụ trách</strong><span>{selectedChef ? '1 đầu bếp' : 'Không bắt buộc'}</span></div><div className="ingredient-picker__chips" aria-live="polite">{selectedChef ? <span className="ingredient-picker__chip">{selectedChef.name}<button className="ingredient-picker__remove" type="button" aria-label={`Bỏ phân công ${selectedChef.name}`} onClick={() => onSelect('')}>×</button></span> : <span className="ingredient-picker__empty">Chưa gán đầu bếp nào.</span>}</div></div>
    <label htmlFor="chefSearch">Tìm đầu bếp</label><input id="chefSearch" type="search" autoComplete="off" placeholder="Tìm đầu bếp theo tên…" value={query} onChange={(event) => setQuery(event.target.value)} aria-describedby="chef-picker-help" aria-controls="chef-options" />
    <small id="chef-picker-help" className="field-help">Chọn một đầu bếp phụ trách món này. Có thể để trống hoặc bỏ phân công bất kỳ lúc nào.</small>
    <fieldset id="chefId" className="ingredient-picker__list" aria-invalid={Boolean(error)} aria-describedby={error ? 'chefId-error chef-picker-help' : 'chef-picker-help'}><legend className="visually-hidden">Chọn đầu bếp phụ trách món ăn</legend><div id="chef-options" className="ingredient-picker__options">{filtered.map((chef) => <label className="ingredient-picker__option" key={chef.id}><input type="radio" name="dishChefId" checked={selectedId === chef.id} onChange={() => onSelect(chef.id)} /><span>{chef.name}</span></label>)}</div>{!chefs.length ? <p className="ingredient-picker__no-results">Chưa có đầu bếp nào để phân công.</p> : query && !filtered.length ? <p className="ingredient-picker__no-results">Không tìm thấy đầu bếp phù hợp.</p> : null}</fieldset>{error && <small id="chefId-error" className="field-error">{error}</small>}
  </div>;
}

function IngredientPicker({ ingredients, selected, error, onToggle }) {
  const [query, setQuery] = React.useState('');
  const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLocaleLowerCase('vi');
  const filtered = ingredients.filter((item) => normalize(item.name).includes(normalize(query.trim())));
  const selectedItems = ingredients.filter((item) => selected.includes(item.id));
  return <div className="form-field form-field-wide ingredient-picker">
    <div className="ingredient-picker__selected" role="group" aria-label="Nguyên liệu đang có trong món"><div className="ingredient-picker__selected-heading"><strong>Đang có trong món</strong><span>{selectedItems.length} nguyên liệu</span></div><div className="ingredient-picker__chips" aria-live="polite">{selectedItems.length ? selectedItems.map((item) => <span className="ingredient-picker__chip" key={item.id}>{item.name}<button className="ingredient-picker__remove" type="button" aria-label={`Bỏ ${item.name} khỏi món`} onClick={() => onToggle(item.id)}>×</button></span>) : <span className="ingredient-picker__empty">Chưa chọn nguyên liệu nào.</span>}</div></div>
    <label htmlFor="ingredientSearch">Thêm nguyên liệu</label><input id="ingredientSearch" type="search" autoComplete="off" placeholder="Tìm nguyên liệu theo tên…" value={query} onChange={(event) => setQuery(event.target.value)} aria-describedby="ingredients-help" aria-controls="ingredient-options" /><small id="ingredients-help" className="field-help">Tìm rồi đánh dấu các nguyên liệu muốn gắn với món. Danh sách được sắp xếp theo tên.</small>
    <fieldset id="ingredientIds" className="ingredient-picker__list" aria-invalid={Boolean(error)} aria-describedby={error ? 'ingredientIds-error ingredients-help' : 'ingredients-help'}><legend className="visually-hidden">Chọn nguyên liệu cho món</legend><div id="ingredient-options" className="ingredient-picker__options">{filtered.map((item) => <label className="ingredient-picker__option" key={item.id}><input type="checkbox" checked={selected.includes(item.id)} onChange={() => onToggle(item.id)} /><span>{item.name}</span></label>)}</div>{query && !filtered.length && <p className="ingredient-picker__no-results">Không tìm thấy nguyên liệu phù hợp.</p>}</fieldset>{error && <small id="ingredientIds-error" className="field-error">{error}</small>}
  </div>;
}

function DishAssignmentPicker({ dishes, selected, error, onToggle }) {
  const [query, setQuery] = React.useState('');
  const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLocaleLowerCase('vi');
  const filtered = dishes.filter((dish) => normalize(dish.name).includes(normalize(query.trim())));
  const selectedDishes = dishes.filter((dish) => selected.includes(dish.id));
  return <div className="form-field form-field-wide ingredient-picker dish-assignment-picker">
    <div className="ingredient-picker__selected" role="group" aria-label="Các món do đầu bếp phụ trách"><div className="ingredient-picker__selected-heading"><strong>Món đầu bếp phụ trách</strong><span>{selectedDishes.length} món</span></div><div className="ingredient-picker__chips" aria-live="polite">{selectedDishes.length ? selectedDishes.map((dish) => <span className="ingredient-picker__chip" key={dish.id}>{dish.name}<button className="ingredient-picker__remove" type="button" aria-label={`Bỏ ${dish.name} khỏi danh sách món phụ trách`} onClick={() => onToggle(dish.id)}>×</button></span>) : <span className="ingredient-picker__empty">Chưa gán món nào cho đầu bếp này.</span>}</div></div>
    <label htmlFor="dishAssignmentSearch">Thêm món phụ trách</label><input id="dishAssignmentSearch" type="search" autoComplete="off" placeholder="Tìm món theo tên…" value={query} onChange={(event) => setQuery(event.target.value)} aria-describedby="dish-assignment-help" aria-controls="dish-assignment-options" /><small id="dish-assignment-help" className="field-help">Đánh dấu các món do đầu bếp phụ trách. Món đang gán cho đầu bếp khác sẽ được chuyển khi lưu.</small>
    <fieldset className="ingredient-picker__list" aria-invalid={Boolean(error)} aria-describedby={error ? 'dishIds-error dish-assignment-help' : 'dish-assignment-help'}><legend className="visually-hidden">Chọn món do đầu bếp phụ trách</legend><div id="dish-assignment-options" className="ingredient-picker__options">{filtered.map((dish) => <label className="ingredient-picker__option" key={dish.id}><input type="checkbox" checked={selected.includes(dish.id)} onChange={() => onToggle(dish.id)} /><span>{dish.name}</span></label>)}</div>{!dishes.length ? <p className="ingredient-picker__no-results">Chưa có món ăn để gán.</p> : query && !filtered.length ? <p className="ingredient-picker__no-results">Không tìm thấy món phù hợp.</p> : null}</fieldset>{error && <small id="dishIds-error" className="field-error">{error}</small>}
  </div>;
}

export { AdminField, clearFieldError, CheckField, ChefPicker, IngredientPicker, DishAssignmentPicker };
