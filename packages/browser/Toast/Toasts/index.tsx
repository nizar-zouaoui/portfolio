import React from "react";

import Toast, { IToast } from "..";

export interface IToasts {
  toasts: IToast[];
}

/**
 * The stack of toasts (`dn-toast-stack--fixed`): pinned bottom right, 32px
 * from the edges, the newest at the bottom, 12px apart; on a phone full
 * width with 16px side margins. Nothing is drawn while there is no toast.
 */
const Toasts: React.FC<IToasts> = ({ toasts }) =>
  toasts.length === 0 ? null : (
    <div className="dn-toast-stack dn-toast-stack--fixed" data-position="bottom-right">
      {toasts.map((currToast) => (
        <Toast key={currToast.id} {...currToast} />
      ))}
    </div>
  );

export default Toasts;
