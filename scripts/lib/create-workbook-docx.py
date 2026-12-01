"""Minimal standards-based OOXML export; no third-party dependencies."""
import json
import sys
import zipfile
from xml.sax.saxutils import escape

blocks = json.load(open(sys.argv[1], encoding="utf-8"))

def run(text):
    return '<w:r><w:t xml:space="preserve">' + escape(text) + '</w:t></w:r>'

def paragraph(text, style=None):
    props = '<w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' if style else ''
    return '<w:p>' + props + run(text) + '</w:p>'

parts = []
for block in blocks:
    if block["type"] == "heading":
        parts.append(paragraph(block["text"], "Title" if block["level"] == 1 else "Heading" + str(block["level"] - 1)))
    elif block["type"] == "paragraph":
        parts.append(paragraph(block["text"]))
    else:
        rows = []
        count = len(block["rows"][0])
        widths = [3100, 6400] if count == 2 else [int(9500 / count)] * count
        for index, row in enumerate(block["rows"]):
            cells = []
            for col, cell in enumerate(row):
                shade = '<w:shd w:fill="EFEEE8"/>' if index == 0 else ''
                cells.append('<w:tc><w:tcPr><w:tcW w:w="' + str(widths[col]) + '" w:type="dxa"/>' + shade + '</w:tcPr>' + paragraph(cell, "TableText") + '</w:tc>')
            rows.append('<w:tr><w:trPr><w:cantSplit/>' + ('<w:tblHeader/>' if index == 0 else '') + '</w:trPr>' + ''.join(cells) + '</w:tr>')
        borders = ''.join('<w:' + edge + ' w:val="single" w:sz="4" w:color="DFDFD7"/>' for edge in ["top", "left", "bottom", "right", "insideH", "insideV"])
        grid = ''.join('<w:gridCol w:w="' + str(w) + '"/>' for w in widths)
        parts.append('<w:tbl><w:tblPr><w:tblW w:w="9500" w:type="dxa"/><w:tblBorders>' + borders + '</w:tblBorders><w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' + ''.join(rows) + '</w:tbl>' + paragraph(''))

ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
document = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + ns + '><w:body>' + ''.join(parts) + '<w:sectPr><w:footerReference w:type="default" r:id="footer"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1150" w:bottom="1100" w:left="1150"/></w:sectPr></w:body></w:document>'
styles = '''<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Noto Sans" w:hAnsi="Noto Sans"/><w:sz w:val="20"/><w:color w:val="232423"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="130" w:line="280" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:sz w:val="58"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/><w:spacing w:before="360" w:after="180"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:keepNext/><w:outlineLvl w:val="1"/><w:spacing w:before="240" w:after="140"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table text"/><w:pPr><w:spacing w:after="40" w:line="250" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="18"/></w:rPr></w:style>
</w:styles>'''
footer = '<w:ftr ' + ns + '><w:p><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="62635E"/></w:rPr><w:t>Mahalo Care | Fictional manual testing only | Page </w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>'
types = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'
rels = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="doc" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
docrels = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="footer" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>'
with zipfile.ZipFile(sys.argv[2], "w", zipfile.ZIP_DEFLATED) as archive:
    for path, content in {"[Content_Types].xml": types, "_rels/.rels": rels, "word/document.xml": document, "word/styles.xml": styles, "word/footer1.xml": footer, "word/_rels/document.xml.rels": docrels}.items():
        archive.writestr(path, content)
print("Editable DOCX created; Word may substitute fonts if Noto Sans is unavailable.")
