import React, { createContext, useContext } from 'react';
export const Selection = createContext<(value: any) => void>(() => {});
export function Link({ href, children, className, title, ids }: any) {
  const select = useContext(Selection);
  return (
    <button
      type="button"
      title={title}
      className={'text-left ' + className}
      onClick={() =>
        select(ids ? { ids } : { account: href.slice('/accounts/'.length) })
      }
    >
      {children}
    </button>
  );
}
