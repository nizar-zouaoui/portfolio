import type { Gallery } from "./types";
import TablePager from "../components/DataTable/Components/TableFooter";

const noop = () => {};

const pager = (
  shown: number,
  page: number,
  pages: number,
  options: { centred?: boolean; nextClassName?: string } = {},
) => (
  <TablePager
    variant={options.centred ? "centred" : "footer"}
    summary={options.centred ? undefined : `Showing ${shown} of 11 patients`}
    page={page}
    currentPage={page}
    totalPages={pages}
    hasPreviousPage={page > 1}
    hasNextPage={page < pages}
    handlePageChange={noop}
    nextClassName={options.nextClassName}
  />
);

export const gallery: Gallery = {
  root: "dn-table-pager",
  items: [
    pager(8, 1, 2),
    pager(5, 2, 3),
    // Last page and focus
    pager(3, 2, 2),
    pager(5, 2, 3, { nextClassName: "is-focus" }),
    // Centred
    pager(0, 1, 2, { centred: true }),
    // Phone
    pager(8, 1, 2),
    // Dark theme
    pager(8, 1, 2),
    pager(5, 2, 3),
  ],
};
