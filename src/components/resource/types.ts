import type { ReactNode } from 'react';

import type { Choice, ChoiceSource } from '@/lib/choices';
import type { ModalSize } from '@/components/ui/modal';

export type Option = { value: string; label: string };

export type FieldKind =
  | 'text'
  | 'password'
  // A colour, chosen from a picker; sent as #rrggbb.
  | 'color'
  | 'textarea'
  // Text the website shows as HTML: <p>, <br>, <strong> and lists.
  | 'html'
  | 'number'
  | 'money'
  | 'percent'
  | 'url'
  // One picture's address, chosen or uploaded through the media library.
  | 'image'
  // An ordered gallery of { url, altText }.
  | 'images'
  | 'code'
  | 'slug'
  | 'time'
  | 'date'
  | 'datetime'
  | 'switch'
  | 'select'
  | 'multiselect'
  // Comma-separated words sent as a list.
  | 'tags';

export type Field = {
  // The API's property; its label is resources.<key>.fields.<name>.
  name: string;
  kind: FieldKind;
  required?: boolean;
  max?: number;
  // Fixed once the record exists (codes); shown only when creating.
  createOnly?: boolean;
  // Only changed on an existing record (an account's status).
  editOnly?: boolean;
  // A value the API takes as a structure, edited as text (one place per line).
  codec?: { toText: (value: unknown) => string; fromText: (text: string) => unknown };
  // A stricter rule than the kind's own (letters-only top-level codes).
  pattern?: { regex: RegExp; message: string };
  options?: Option[];
  // Choices from the API, shown in the searchable dropdown: a short list loaded once, or a
  // long one the API searches a page at a time (pagedSource).
  optionsFrom?: ChoiceSource;
  // Choices that follow another value of the form (units that fit how an item is sold).
  optionsFor?: (values: Record<string, unknown>) => ChoiceSource;
  // Emptied when the field of this name changes, so a choice that no longer fits does not stay.
  dependsOn?: string;
  // Labels of the saved values, read from the record being edited, so none is fetched.
  known?: (row: Record<string, unknown>) => Choice[];
  // Takes the whole row of the form.
  wide?: boolean;
  // A heading the field starts, from resources.<key>.sections.<section>.
  section?: string;
  defaultValue?: string | boolean | string[];
  // A code made for a new record, never typed. `name: 'code'` is made so by default; give this to
  // make another code field so (a SKU), with its own start and separator.
  auto?: { prefix?: string; separator?: '_' | '-' };
  // Shown only while this is true of what the form holds now (dates only for a dated offer).
  showWhen?: (values: Record<string, unknown>) => boolean;
  // Shown under the field, from what the form holds now (a count of what the choice will add).
  after?: (values: Record<string, unknown>) => ReactNode;
};

export type Cell<T> = {
  // A field name, or its own label under resources.<key>.fields.
  key: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | boolean | null | undefined;
  // What the column's search box matches; the sort value unless given, null for no box.
  filterValue?: ((row: T) => string | null | undefined) | null;
  align?: 'left' | 'right';
  className?: string;
};

export type InlineEdit<T> = {
  type: 'money' | 'quantity';
  // The plain number the box starts with.
  value: (row: T) => string | number | null | undefined;
  // Saves it; without this the record's own path is patched with { [column]: value }.
  save?: (row: T, value: string) => Promise<unknown>;
  // A count may be zero; a price may not.
  allowZero?: boolean;
};

export type Resource<T> = {
  // Messages under resources.<key>; query key for its list.
  key: string;
  // The API's admin path: '/admin/units'.
  path: string;
  // Lists either come whole or a page at a time with `q` searched by the API.
  list: 'all' | 'paged';
  rowId: (row: T) => string;
  // How a record is named in titles and the delete question.
  rowLabel: (row: T) => string;
  columns: Cell<T>[];
  fields: Field[];
  // Searching a whole list happens here; a paged one asks the API.
  matches?: (row: T, query: string) => boolean;
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  modalSize?: ModalSize;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  // Off for lists the API cannot search.
  searchable?: boolean;
  // A list that comes inside another record (a kit's items), loaded whole.
  loadAll?: () => Promise<T[]>;
  // Where a paged list is read from when that is not `path` (which still takes the edits).
  listPath?: string;
  // Extra query sent with every list request.
  listQuery?: Record<string, string>;
  // An Excel download of the list, taking its filters and search.
  exportPath?: string;
  // When the API takes a different shape than the fields (one line sent as a list…).
  shapeBody?: (body: Record<string, unknown>) => Record<string, unknown>;
  // A rule across fields, checked before sending; names the field to mark.
  check?: (values: Record<string, unknown>) => { field: string; message: string } | null;
  // Asks before saving something that changes what people can do; null saves straight away.
  confirm?: (
    values: Record<string, unknown>,
    row?: T,
  ) => { title: string; description: string } | null;
  // A record as its form edits it, when the API nests what the form sends as ids.
  formRow?: (row: T) => Record<string, unknown>;
  // The query root it refreshes with: packs of a product refresh the product list too.
  scope?: string;
  // One record with no id (the shop's settings): read and saved at its path with this method.
  singleton?: 'PUT' | 'PATCH';
  // Moves money or stock: the form sends one Idempotency-Key, so a retry cannot repeat it.
  idempotent?: boolean;
  // How a new record is sent; PUT for a list that replaces the old one.
  submitMethod?: 'POST' | 'PUT' | 'PATCH';
  // The order shown on the website is set by dragging rows, not by typing numbers.
  reorder?: boolean;
  // Its own screen for arranging, for a list that is more than one flat row of records (a menu with
  // headings and links under them). Used in place of the plain arranging list.
  arrange?: (props: { open: boolean; onOpenChange: (open: boolean) => void }) => ReactNode;
  // Fields offered as columns of the bulk-entry grid; leave out for no bulk entry.
  bulk?: string[];
  // Where a row is used (groups, offers, kits ...): asked before a delete, and a row in use is not deleted.
  usagePath?: (row: T) => string;
  // Rows kept together under a heading each: units by what they measure. `order` fixes the headings.
  groupBy?: {
    of: (row: T) => string;
    label: (key: string) => string;
    order: readonly string[];
    // Each heading opens and closes its rows (closed to begin with); `summary` is said on the closed line.
    collapsible?: boolean;
    summary?: (rows: T[]) => ReactNode;
    openWhen?: readonly string[];
    actions?: (rows: T[]) => ReactNode;
  };
  // Columns whose number is changed right in the list: click, type, Enter. The column's key is the field.
  inline?: Record<string, InlineEdit<T>>;
};
