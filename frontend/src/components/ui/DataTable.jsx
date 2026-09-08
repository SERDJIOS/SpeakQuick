function getCellValue(row, column) {
  if (typeof column.cell === 'function') {
    return column.cell({ row: { original: row }, getValue: () => row[column.accessorKey] });
  }

  return row[column.accessorKey];
}

export function DataTable({ columns, data, emptyMessage = 'No data yet' }) {
  return (
    <div className="data-table-shell">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.accessorKey || column.header}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length > 0 ? (
            data.map((row, rowIndex) => (
              <tr key={row.id || row.email || row.name || row.task || rowIndex}>
                {columns.map((column) => (
                  <td key={column.accessorKey || column.header}>{getCellValue(row, column)}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="data-table-empty" colSpan={columns.length}>{emptyMessage}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
