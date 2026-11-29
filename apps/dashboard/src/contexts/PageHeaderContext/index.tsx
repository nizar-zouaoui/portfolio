import React, { createContext, ReactNode, useMemo, useState } from "react";

import { PageName } from "components/Layout";

export type PageHeaderContextType = {
  title: PageName;
  description: string;
  buttons?: ReactNode;
  icon?: ReactNode;
  setTitle: React.Dispatch<React.SetStateAction<PageName>>;
  setDescription: React.Dispatch<React.SetStateAction<string>>;
  setButtons: React.Dispatch<React.SetStateAction<ReactNode>>;
  setIcon: React.Dispatch<React.SetStateAction<ReactNode>>;
};

// eslint-disable-next-line react-refresh/only-export-components -- the context and its provider share this module; splitting them is a refactor, not a lint fix.
export const PageHeaderContext = createContext<
  PageHeaderContextType | undefined
>(undefined);

export const PageHeaderProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [title, setTitle] = useState<PageName>("Home");
  const [description, setDescription] = useState<string>("");
  const [buttons, setButtons] = useState<ReactNode>();
  const [icon, setIcon] = useState<ReactNode>();

  const value = useMemo(
    () => ({
      title,
      description,
      buttons,
      setTitle,
      setDescription,
      setButtons,
      icon,
      setIcon,
    }),
    [title, description, buttons, icon]
  );

  return (
    <PageHeaderContext.Provider value={value}>
      {children}
    </PageHeaderContext.Provider>
  );
};
