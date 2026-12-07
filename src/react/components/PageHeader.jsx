import React from 'react';

/** First owned React region. Other legacy DOM stays outside this component. */
export function PageHeader({view,title,description}){
 return <><div className="eyebrow">WORKPULSE / {view.toUpperCase()}</div>
  <h1 className="page-title" tabIndex={-1}>{title}</h1>
  <p className="page-desc">{description}</p></>;
}
