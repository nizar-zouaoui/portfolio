import React from "react";

import Toast, { IToast } from "..";

export interface IToasts {
  toasts: IToast[];
}

type Position = NonNullable<IToast["position"]>;

const DEFAULT_POSITION: Position = "bottom-right";

const positionStyles: Record<Position, string> = {
  "top-right": "top-8 right-8 items-end",
  "top-left": "top-8 left-8 items-start",
  "bottom-right": "bottom-8 right-8 items-end",
  "bottom-left": "bottom-8 left-8 items-start",
};

const Toasts: React.FC<IToasts> = ({ toasts }) => {
  // One fixed container per corner that has a toast.
  const positions = Array.from(
    new Set(toasts.map((currToast) => currToast.position ?? DEFAULT_POSITION))
  );

  return (
    <>
      {positions.map((position) => (
        <div
          key={position}
          data-position={position}
          className={`fixed z-50 m-4 flex flex-col space-y-2 ${positionStyles[position]}`}
        >
          {toasts
            .filter(
              (currToast) => (currToast.position ?? DEFAULT_POSITION) === position
            )
            .map((currToast) => (
              <Toast
                id={currToast.id}
                key={currToast.id}
                message={currToast.message}
                type={currToast.type}
                timer={currToast.timer}
                size={currToast.size}
                closable={currToast.closable}
                position={currToast.position}
              />
            ))}
        </div>
      ))}
    </>
  );
};

export default Toasts;
