import { useCallback, useEffect, useRef } from "react";
import { createSearchParams, useLocation, useSearchParams } from "react-router";

type SearchParamsTuple = ReturnType<typeof useSearchParams>;

/**
 * `useSearchParams` for a list that keeps its query in the address: the
 * setter writes only while the address is still the page the list was
 * mounted on.
 *
 * A list writes its query in an effect. When the user leaves the page (Back,
 * a link), that effect can run once more after the address has changed and
 * before the list is unmounted, and react-router resolves the write against
 * the address of that moment. So the query landed on the next page: the
 * patients list opened with the appointments list's `sort-field=startsAt`,
 * and its API answered 422. Such a late write is dropped here.
 *
 * A list that stays mounted while its own path changes stops writing; no
 * list of the dashboard does that.
 *
 * A write that would leave the query as it is is dropped too. Every write
 * is a navigation, which gives a new setter, which runs the list's effect
 * again: with a route loader (the appointments list) that loop never ended,
 * the loader ran again and again and the page never settled.
 */
const useOwnSearchParams = (): SearchParamsTuple => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  // Both views of "where the list was mounted": the router's (what this
  // render sees) and the browser's (already changed when Back was pressed,
  // even if the router has not rendered the next page yet).
  const own = useRef({ route: pathname, address: window.location.pathname });

  // Read at write time, so the setter changes only with the path.
  const current = useRef(searchParams);
  useEffect(() => {
    current.current = searchParams;
  }, [searchParams]);

  const setOwnSearchParams = useCallback<SearchParamsTuple[1]>(
    (next, options) => {
      if (pathname !== own.current.route) return;
      if (window.location.pathname !== own.current.address) return;
      if (typeof next !== "function" && createSearchParams(next).toString() === current.current.toString()) return;
      setSearchParams(next, options);
    },
    [pathname, setSearchParams]
  );

  return [searchParams, setOwnSearchParams];
};

export default useOwnSearchParams;
