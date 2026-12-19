"""원본 통합시트에서 D-2 시트만 뽑아 빈 양식(6주차 포함)으로 만들고 site/template.js 에 base64로 넣는다.
사용: python build_template.py <원본.xlsx>"""
import sys, io, base64, copy, re
import openpyxl
from openpyxl.formula.translate import Translator
from openpyxl.utils import get_column_letter as L

src = sys.argv[1]
wb = openpyxl.load_workbook(src)
for n in list(wb.sheetnames):
    if n != 'D-2':
        del wb[n]
ws = wb['D-2']
BLOCK = 17
LAST = 27  # AA

# ---- 1) 6주차 블록 추가: 89~100 꼬리를 +17 로 밀고, 72~88 을 89~105 로 복사 ----
tail_merges = [m for m in list(ws.merged_cells.ranges) if m.min_row >= 89]
for m in tail_merges:
    ws.unmerge_cells(str(m))
ws.move_range(f"A89:AA100", rows=BLOCK, cols=0, translate=True)
for r in range(100, 88, -1):  # 행 높이도 이동
    h = ws.row_dimensions[r].height
    ws.row_dimensions[r + BLOCK].height = h
for m in tail_merges:
    ws.merge_cells(start_row=m.min_row + BLOCK, start_column=m.min_col,
                   end_row=m.max_row + BLOCK, end_column=m.max_col)
blk_merges = [m for m in list(ws.merged_cells.ranges) if 72 <= m.min_row <= 88]
for r in range(72, 89):
    nr = r + BLOCK
    ws.row_dimensions[nr].height = ws.row_dimensions[r].height
    for c in range(1, LAST + 1):
        s = ws.cell(r, c); d = ws.cell(nr, c)
        d._style = copy.copy(s._style)
        v = s.value
        if isinstance(v, str) and v.startswith('='):
            v = Translator(v, origin=s.coordinate).translate_formula(d.coordinate)
        d.value = v
for m in blk_merges:
    ws.merge_cells(start_row=m.min_row + BLOCK, start_column=m.min_col,
                   end_row=m.max_row + BLOCK, end_column=m.max_col)
ws['A89'] = '▼6주차'

# ---- 2) 입력값 비우기 / 총고객수 수식에 G고객 포함 ----
DAYCOLS = [2, 4, 6, 8, 10, 12, 14]
for k in range(6):
    b = 4 + BLOCK * k
    ws.cell(b + 1, 1)  # 날짜행
    for c in DAYCOLS:
        ws.cell(b + 1, c).value = None                       # 날짜 라벨
        for o in (2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16):
            for cc in (c, c + 1):
                cell = ws.cell(b + o, cc)
                if not (isinstance(cell.value, str) and str(cell.value).startswith('=')):
                    try: cell.value = None
                    except AttributeError: pass              # 병합 보조칸
        col = L(c)
        ws.cell(b + 11, c).value = f"=({col}{b+4}+{col}{b+5}+{col}{b+6}+{col}{b+7}+{col}{b+8}+{col}{b+9}+{col}{b+10})"
    # 주 목표 칸 비우기 (T:V, U:V)
    for o in range(2, 17):
        for cc in (20, 21):
            cell = ws.cell(b + o, cc)
            if not (isinstance(cell.value, str) and str(cell.value).startswith('=')):
                try: cell.value = None
                except AttributeError: pass
# 상단/메모 비우기
for a in ('B3', 'E3', 'I3', 'M3', 'P3', 'S3', 'U3', 'X3', 'Z3', 'F2'):
    try: ws[a].value = None
    except AttributeError: pass
ws['A2'] = '2026년 (    6)월'
memo = ws['A108']
print('memo cell A108 =', memo.value, '| A107 =', ws['A107'].value)
memo.value = None
for r in ws.iter_rows(min_row=1, max_row=117):
    for c in r:
        if isinstance(c.value, str) and c.value.startswith('=') and ('D-1' in c.value or '[' in c.value):
            print('외부참조?', c.coordinate, c.value)

buf = io.BytesIO(); wb.save(buf)
open('template_check.xlsx', 'wb').write(buf.getvalue())
js = "window.D2_TEMPLATE_B64='" + base64.b64encode(buf.getvalue()).decode() + "';\n"
open('../site/template.js', 'w').write(js)
print('ok', len(buf.getvalue()), 'bytes')
