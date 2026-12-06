/* Pembuat .pptx mini tanpa pustaka luar (aplikasi tetap jalan offline). Hasilnya bisa diedit di PowerPoint:
   teks = kotak teks, tabel = tabel PowerPoint asli, grafik batang = bentuk persegi, logo = gambar.
   pptxBlob({ slides: [[ shape, … ], …] }) → Blob. Satuan posisi: inci, slide 13.333 × 7.5 (16:9).
   shape: { t: 'text', x, y, w, h, text | runs, size, bold, color, align, valign, fill, line, round, inset }
          { t: 'rect', x, y, w, h, fill, line, round }
          { t: 'table', x, y, colW: [..], rowH, rows: [[ cell ]], size }  cell: { text, bold, color, fill, align, span, rowSpan, size }
          { t: 'img', x, y, w, h, png: Uint8Array } */
(() => {
  const E = v => Math.round(v * 914400);
  const xe = v => String(v ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const hex = c => String(c || '000000').replace('#', '').toUpperCase().padStart(6, '0').slice(0, 6);
  const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const fillX = f => f ? `<a:solidFill><a:srgbClr val="${hex(f)}"/></a:solidFill>` : '<a:noFill/>';
  const lnX = (l, w = 9525) => l ? `<a:ln w="${w}"><a:solidFill><a:srgbClr val="${hex(l)}"/></a:solidFill></a:ln>` : '<a:ln><a:noFill/></a:ln>';
  const runX = (r, d) => `<a:r><a:rPr lang="en-US" sz="${Math.round((r.size || d.size || 12) * 100)}"${(r.bold ?? d.bold) ? ' b="1"' : ''} dirty="0">${fillX(r.color || d.color || '1F2937')}<a:latin typeface="Calibri"/><a:cs typeface="Calibri"/></a:rPr><a:t>${xe(r.text)}</a:t></a:r>`;
  // teks: "\n" = paragraf baru; runs = [{ text, bold, color, size }]
  const parasX = (o, d) => {
    const runs = o.runs || [{ text: o.text ?? '' }], ps = [[]];
    runs.forEach(r => String(r.text ?? '').split('\n').forEach((part, i) => { if (i) ps.push([]); ps[ps.length - 1].push({ ...r, text: part }); }));
    const al = { l: 'l', c: 'ctr', r: 'r' }[d.align || 'l'];
    return ps.map(p => `<a:p><a:pPr algn="${al}"/>${p.filter(r => r.text !== '').map(r => runX(r, d)).join('')}<a:endParaRPr lang="en-US" sz="${Math.round((d.size || 12) * 100)}" dirty="0"/></a:p>`).join('');
  };
  const xfrm = s => `<a:xfrm><a:off x="${E(s.x)}" y="${E(s.y)}"/><a:ext cx="${E(s.w)}" cy="${E(s.h)}"/></a:xfrm>`;
  function shapeX(s, id, relImg) {
    if (s.t === 'img') return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Gambar ${id}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>
      <p:blipFill><a:blip r:embed="${relImg}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(s)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
    if (s.t === 'table') {
      const W = s.colW.reduce((a, b) => a + b, 0), H = s.rows.length * (s.rowH || 0.3);
      const cellX = c => {
        if (c.merged) return `<a:tc${c.merged === 'h' ? ' hMerge="1"' : ' vMerge="1"'}><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US" dirty="0"/></a:p></a:txBody><a:tcPr/></a:tc>`;
        const b = `<a:solidFill><a:srgbClr val="${hex(s.border || 'C9D1DC')}"/></a:solidFill>`;
        return `<a:tc${c.span > 1 ? ` gridSpan="${c.span}"` : ''}${c.rowSpan > 1 ? ` rowSpan="${c.rowSpan}"` : ''}><a:txBody><a:bodyPr/><a:lstStyle/>${parasX(c, { size: c.size || s.size || 9, bold: c.bold, color: c.color, align: c.align })}</a:txBody>
          <a:tcPr marL="54864" marR="54864" marT="27432" marB="27432" anchor="ctr">${['lnL', 'lnR', 'lnT', 'lnB'].map(k => `<a:${k} w="6350">${b}</a:${k}>`).join('')}${fillX(c.fill)}</a:tcPr></a:tc>`;
      };
      return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Tabel ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>
        <p:xfrm><a:off x="${E(s.x)}" y="${E(s.y)}"/><a:ext cx="${E(W)}" cy="${E(H)}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/>
        <a:tblGrid>${s.colW.map(w => `<a:gridCol w="${E(w)}"/>`).join('')}</a:tblGrid>${s.rows.map(r => `<a:tr h="${E(s.rowH || 0.3)}">${r.map(cellX).join('')}</a:tr>`).join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
    }
    const geom = s.round ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${s.round}"/></a:avLst></a:prstGeom>` : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
    const ins = E(s.inset ?? 0.05);
    const body = s.t === 'text' ? `<p:txBody><a:bodyPr wrap="square" lIns="${ins}" tIns="${ins}" rIns="${ins}" bIns="${ins}" anchor="${{ t: 't', m: 'ctr', b: 'b' }[s.valign || 't']}" rtlCol="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>${parasX(s, s)}</p:txBody>` : '';
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${s.t === 'text' ? 'Teks' : 'Bentuk'} ${id}"/><p:cNvSpPr${s.t === 'text' && !s.fill && !s.line ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr>
      <p:spPr>${xfrm(s)}${geom}${fillX(s.fill)}${lnX(s.line, s.lineW ? E(s.lineW / 72) : 9525)}</p:spPr>${body}</p:sp>`;
  }
  const THEME = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="LPS"><a:themeElements>
<a:clrScheme name="LPS"><a:dk1><a:srgbClr val="1F2937"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="0F1D33"/></a:dk2><a:lt2><a:srgbClr val="F4F6F8"/></a:lt2>
<a:accent1><a:srgbClr val="0F1D33"/></a:accent1><a:accent2><a:srgbClr val="7A1F2B"/></a:accent2><a:accent3><a:srgbClr val="11734B"/></a:accent3><a:accent4><a:srgbClr val="5A3286"/></a:accent4><a:accent5><a:srgbClr val="2A7F8E"/></a:accent5><a:accent6><a:srgbClr val="C4661F"/></a:accent6>
<a:hlink><a:srgbClr val="2A7F8E"/></a:hlink><a:folHlink><a:srgbClr val="5A3286"/></a:folHlink></a:clrScheme>
<a:fontScheme name="LPS"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>
<a:fmtScheme name="LPS"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
<a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
  const SPTREE0 = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const MASTER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${SPTREE0}</p:spTree></p:cSld>
<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;
  const LAYOUT = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Kosong"><p:spTree>${SPTREE0}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
  const REL = (rels) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.map(([id, type, target]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`).join('')}</Relationships>`;
  function pptxBlob(deck) {
    const files = [], media = [], mediaIdx = new Map(); // gambar yang sama (mis. logo di tiap slide) disimpan sekali
    deck.slides.forEach((shapes, si) => {
      const rels = [['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']];
      const body = shapes.map((s, i) => {
        let rid = '';
        if (s.t === 'img') { let n = mediaIdx.get(s.png); if (!n) { media.push(s.png); n = media.length; mediaIdx.set(s.png, n); } rid = 'rId' + (rels.length + 1); rels.push([rid, 'image', `../media/image${n}.png`]); }
        return shapeX(s, i + 2, rid);
      }).join('');
      files.push({ name: `ppt/slides/slide${si + 1}.xml`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld ${NS}><p:cSld><p:spTree>${SPTREE0}${body}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>` });
      files.push({ name: `ppt/slides/_rels/slide${si + 1}.xml.rels`, data: REL(rels) });
    });
    media.forEach((png, i) => files.push({ name: `ppt/media/image${i + 1}.png`, data: png }));
    const n = deck.slides.length;
    files.unshift(
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
${deck.slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: REL([['rId1', 'officeDocument', 'ppt/presentation.xml']]) },
      { name: 'ppt/presentation.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
<p:sldIdLst>${deck.slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>` },
      { name: 'ppt/_rels/presentation.xml.rels', data: REL([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'theme', 'theme/theme1.xml'], ...deck.slides.map((_, i) => ['rId' + (i + 3), 'slide', `slides/slide${i + 1}.xml`])]) },
      { name: 'ppt/slideMasters/slideMaster1.xml', data: MASTER },
      { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: REL([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']]) },
      { name: 'ppt/slideLayouts/slideLayout1.xml', data: LAYOUT },
      { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: REL([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]) },
      { name: 'ppt/theme/theme1.xml', data: THEME });
    return zipBlob(files, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
  }
  // data URL PNG → { png: Uint8Array, w, h } (ukuran piksel dari header PNG)
  const pngDari = url => { const b = atob(String(url).split(',')[1] || ''), u = Uint8Array.from(b, c => c.charCodeAt(0));
    const dv = new DataView(u.buffer); return u.length > 24 ? { png: u, w: dv.getUint32(16), h: dv.getUint32(20) } : null; };
  const g = typeof window !== 'undefined' ? window : globalThis;
  g.pptxBlob = pptxBlob; g.pngDari = pngDari;
})();
