import openpyxl, json, sys
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
ws = wb['D-2']
d = {c.coordinate: c.value for row in ws.iter_rows(min_row=1, max_row=90) for c in row if c.value is not None}
json.dump(d, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
print(len(d))
