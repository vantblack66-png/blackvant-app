import type { ReactNode } from 'react';

export interface Column {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (row: Record<string, unknown>) => ReactNode;
}

export interface TableProps {
  columns: Column[];
  data: Record<string, unknown>[];
  rowKey: string;
  className?: string;
}

export function Table({
  columns,
  data,
  rowKey,
  className = '',
}: TableProps) {
  if (!data.length) {
    return null;
  }

  return (
    <div className={`rounded-xl border border-white/10 overflow-hidden ${className}`}>
      <table className="w-full text-left text-[11px]">
        <thead className="bg-bg-base">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="px-4 py-3 border-b border-white/10 text-left align-middle font-medium text-text-tertiary uppercase tracking-wider"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {data.map((row) => (
            <tr key={String(row[rowKey])} className="hover:bg-white/[0.02] transition-colors">
              {columns.map((column) => {
                const value = column.render ? column.render(row) : row[column.key];
                return (
                  <td
                    key={column.key}
                    className="px-4 py-3 border-b border-white/10 align-middle text-text-primary"
                  >
                    {String(value ?? '')}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default Table;
