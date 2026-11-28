import { useState } from 'react';
import { createSection, deleteSection, reorderSections, updateSection } from '../../lib/data';
import { templateOptions } from '../sections/SectionBlock';

export default function SectionsPanel({ sections, userId, onChange, onError }) {
  const [title, setTitle] = useState('');
  const [template, setTemplate] = useState('list');
  const [kind, setKind] = useState('entry');
  const [busy, setBusy] = useState(false);

  const guard = async (action) => {
    setBusy(true);
    try {
      await action();
      await onChange();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const add = (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    guard(async () => {
      await createSection(userId, { title: title.trim(), template, kind: kind.trim() || 'entry' });
      setTitle('');
    });
  };

  const move = (index, direction) => {
    const next = [...sections];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    guard(() => reorderSections(next));
  };

  const remove = (section) => {
    if (!window.confirm(`删除板块「${section.title}」？里面的内容也会一起删掉。`)) return;
    guard(() => deleteSection(section.id));
  };

  return (
    <div data-component="admin-sections">
      <form className="admin-form" onSubmit={add}>
        <div className="admin-form-row">
          <div className="field" style={{ marginTop: 0, flex: 2 }}>
            <label className="label" htmlFor="new-section-title">
              新板块标题
            </label>
            <input
              id="new-section-title"
              className="input"
              value={title}
              placeholder="例如：播客、读书笔记、随手拍"
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="new-section-template">
              用哪个模板
            </label>
            <select
              id="new-section-template"
              className="input"
              value={template}
              onChange={(event) => setTemplate(event.target.value)}
            >
              {templateOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="new-section-kind">
              类型标签
            </label>
            <input
              id="new-section-kind"
              className="input"
              value={kind}
              placeholder="journal / works …"
              onChange={(event) => setKind(event.target.value)}
            />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          添加板块
        </button>
      </form>

      <div className="admin-list">
        {sections.length === 0 && <p className="caption">还没有板块。先添加一个，或者点上面的「生成默认板块」。</p>}
        {sections.map((section, index) => (
          <div className="admin-row" key={section.id}>
            <div className="admin-row-main">
              <input
                className="input input-flat"
                aria-label="板块标题"
                key={`title-${section.id}-${section.title}`}
                defaultValue={section.title}
                onBlur={(event) => {
                  if (event.target.value !== section.title) {
                    guard(() => updateSection(section.id, { title: event.target.value }));
                  }
                }}
              />
              <span className="caption">
                {section.entries.length} 条内容 · 类型 {section.kind}
              </span>
            </div>

            <select
              className="input input-compact"
              aria-label="模板"
              value={section.template}
              onChange={(event) => guard(() => updateSection(section.id, { template: event.target.value }))}
            >
              {templateOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <label className="admin-toggle">
              <input
                type="checkbox"
                checked={section.visible}
                onChange={(event) => guard(() => updateSection(section.id, { visible: event.target.checked }))}
              />
              前台显示
            </label>

            <div className="admin-row-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => move(index, -1)} disabled={index === 0 || busy}>
                ↑
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => move(index, 1)}
                disabled={index === sections.length - 1 || busy}
              >
                ↓
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => remove(section)} disabled={busy}>
                删除
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
