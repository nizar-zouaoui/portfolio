import React, { useCallback } from "react";

import Icons from "../../Icons";

interface ISearchInputProps {
  searchTerm: string;
  setSearchTerm: (searchTerm: string) => void;
  className?: string;
  maxLength?: number;
  placeholder?: string;
  disabled?: boolean;
}

const SearchInput: React.FC<ISearchInputProps> = ({
  searchTerm,
  setSearchTerm,
  className = "",
  maxLength = 255,
  placeholder = "Search...",
  disabled = false,
}) => {
  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      // No stripping: names such as O'Brien or A&B must be searchable, and
      // React escapes whatever is rendered. maxLength limits the length.
      setSearchTerm(e.target.value);
    },
    [setSearchTerm]
  );

  return (
    <div className={`relative ${className}`}>
      <input
        type="text"
        placeholder={placeholder}
        value={searchTerm}
        onChange={handleSearchChange}
        maxLength={maxLength}
        disabled={disabled}
        className="w-full p-2 pr-10 border rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 dark:placeholder-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Search input"
        role="searchbox"
      />
      <Icons.Search
        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
};

export default SearchInput;
