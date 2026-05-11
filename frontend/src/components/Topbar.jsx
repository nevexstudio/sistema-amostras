import React from 'react';

export default function Topbar({ title, children }) {
  return (
    <div className="topbar">
      <h2>{title}</h2>
      <div className="topbar-actions">{children}</div>
    </div>
  );
}
