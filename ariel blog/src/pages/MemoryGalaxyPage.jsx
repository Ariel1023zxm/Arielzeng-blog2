              </button>
            ))}
          </div>
        </div>
        <div className="galaxy-count"><strong>{visibleStars.length}</strong> / {stars.length} MEMORIES</div>
        <div className="galaxy-hint">拖动星空探索 · 滚轮缩放 · 点击星星，重新打开那段记忆</div>
      </section>

      <div className="galaxy-zoom" aria-label="缩放控制">
        <button type="button" aria-label="缩小" onClick={() => changeZoom(-.15)}><ZoomOut size={15} /></button>
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="放大" onClick={() => changeZoom(.15)}><ZoomIn size={15} /></button>
        <button type="button" aria-label="回到星云中心" onClick={() => { cameraRef.current.targetX = 0; cameraRef.current.targetY = 0; cameraRef.current.targetZoom = 1; setZoom(1); }}><Compass size={15} /></button>
      </div>

      {hovered && !selected && (
        <div className="galaxy-hover" style={{ left: clamp(hovered.screenX + 18, 12, window.innerWidth - 240), top: clamp(hovered.screenY + 18, 12, window.innerHeight - 90) }}>
          <small>{hovered.mood.label} · {formatDate(hovered)}</small>
          <strong>{hovered.title || '未命名的记忆'}</strong>
        </div>
      )}

      {selected && (
        <div className="galaxy-panel-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePanel(); }}>
          <aside className="galaxy-panel" role="dialog" aria-modal="true" aria-labelledby="galaxy-entry-title">
            <div className="galaxy-panel-close">
              <span>MEMORY / {String(selected.index + 1).padStart(2, '0')}</span>
              <button type="button" aria-label="关闭文章预览" onClick={closePanel}><X size={17} /></button>
            </div>
            <div className="galaxy-panel-mood" style={{ '--mood': selected.mood.color }}><i />{selected.mood.label} · 一段记忆</div>
            <h2 id="galaxy-entry-title">{selected.title || '未命名的记忆'}</h2>
            <div className="galaxy-panel-date">{formatDate(selected)}{selected.tag ? `  ·  ${selected.tag}` : ''}</div>
            <p className="galaxy-panel-excerpt">{selected.excerpt || (selected.body || '').replace(/\n+/g, ' ').slice(0, 180) || '这颗星星暂时没有留下摘要。'}</p>
            <div className="galaxy-panel-rule" />
            <Link className="galaxy-panel-read" to={`/post/${entryKey(selected)}`} onClick={closePanel}>
              <BookOpen size={15} /> 阅读完整文章 <ArrowUpRight size={14} />
            </Link>
            <p className="galaxy-panel-note">星星只是这篇文章在星云中的另一种形态。它仍然属于普通 Blog 中的同一篇记录。</p>
          </aside>
        </div>
      )}

      {loading && <div className="galaxy-loading"><div><Sparkles size={22} strokeWidth={1.2} /><p>正在整理记忆星图……</p></div></div>}
      {!loading && loadError && <div className="galaxy-error"><div><p>星云暂时没有回应。</p><span>{loadError}</span><br /><button type="button" onClick={() => window.location.reload()}>重新尝试</button></div></div>}
      {!loading && !loadError && stars.length === 0 && <div className="galaxy-error"><div><p>这里还没有星星。</p><span>当你在普通 Blog 发布公开文章，它们就会慢慢聚集在这里。</span></div></div>}
    </main>
  );
}
