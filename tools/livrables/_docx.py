"""Briques communes des livrables Word (manuels, rapports) : styles, tableaux, page de garde, sommaire, pied de page."""
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

VERT = '2A7B41'
GRIS = 'F3F4F6'
POLICE = 'Calibri'


def _ombrer(cellule, couleur):
    tc_pr = cellule._tc.get_or_add_tcPr()
    ombre = OxmlElement('w:shd')
    ombre.set(qn('w:val'), 'clear')
    ombre.set(qn('w:color'), 'auto')
    ombre.set(qn('w:fill'), couleur)
    tc_pr.append(ombre)


def _champ(paragraphe, code):
    for type_, texte in (('begin', None), (None, code), ('separate', None), (None, ' '), ('end', None)):
        run = paragraphe.add_run()
        if type_:
            el = OxmlElement('w:fldChar')
            el.set(qn('w:fldCharType'), type_)
        else:
            el = OxmlElement('w:instrText' if texte == code else 'w:t')
            el.set(qn('xml:space'), 'preserve')
            el.text = texte
        run._r.append(el)


# Textes fixes du modèle (couverture, pied de page, sommaire) selon la langue du document.
LIBELLES = {
    'fr': {'partenaires': 'SNT Partners  ×  CHAI Cameroun  /  MINSANTE-DOSTS', 'plateforme': 'Plateforme LMASC', 'reference': 'Référence', 'version': 'Version', 'statut': 'Statut', 'page': 'Page',
           'sommaire': 'Sommaire', 'aide_sommaire': '(Clic droit sur le sommaire, « Mettre à jour les champs », pour afficher les numéros de page.)'},
    'en': {'partenaires': 'SNT Partners  ×  CHAI Cameroon  /  MINSANTE-DOSTS', 'plateforme': 'LMASC platform', 'reference': 'Reference', 'version': 'Version', 'statut': 'Status', 'page': 'Page',
           'sommaire': 'Contents', 'aide_sommaire': '(Right-click the contents, then « Update field », to show the page numbers.)'},
}


class Livrable:
    def __init__(self, titre, sous_titre, reference, version, statut, langue='fr'):
        self.langue = langue
        self.t = LIBELLES[langue]
        self.d = Document()
        self.titre = titre
        s = self.d.sections[0]
        s.page_width, s.page_height = Cm(21), Cm(29.7)
        s.left_margin = s.right_margin = Cm(2.2)
        s.top_margin, s.bottom_margin = Cm(2.2), Cm(2.0)
        st = self.d.styles
        st['Normal'].font.name = POLICE
        st['Normal'].font.size = Pt(10.5)
        st['Normal'].paragraph_format.space_after = Pt(6)
        st['Normal'].paragraph_format.line_spacing = 1.12
        for nom, taille, avant in (('Heading 1', 16, 18), ('Heading 2', 13, 12), ('Heading 3', 11, 8)):
            h = st[nom]
            h.font.name, h.font.size, h.font.bold = POLICE, Pt(taille), True
            h.font.color.rgb = RGBColor.from_string(VERT)
            h.paragraph_format.space_before, h.paragraph_format.space_after = Pt(avant), Pt(6)
            h.paragraph_format.keep_with_next = True
            rpr = h.element.get_or_add_rPr()
            fonts = rpr.find(qn('w:rFonts'))
            if fonts is None:
                fonts = OxmlElement('w:rFonts')
                rpr.append(fonts)
            for a in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'):
                fonts.set(qn(a), POLICE)
        self._garde(titre, sous_titre, reference, version, statut)
        self._pied(titre, version)

    def _garde(self, titre, sous_titre, reference, version, statut):
        d = self.d
        for _ in range(5):
            d.add_paragraph()
        p = d.add_paragraph()
        r = p.add_run(self.t['partenaires'])
        r.font.size, r.font.color.rgb = Pt(11), RGBColor.from_string('6B7280')
        p = d.add_paragraph()
        r = p.add_run(self.t['plateforme'])
        r.font.size, r.bold = Pt(14), True
        p = d.add_paragraph()
        r = p.add_run(titre)
        r.font.size, r.bold, r.font.color.rgb = Pt(28), True, RGBColor.from_string(VERT)
        p.paragraph_format.space_after = Pt(4)
        p = d.add_paragraph()
        r = p.add_run(sous_titre)
        r.font.size, r.font.color.rgb = Pt(13), RGBColor.from_string('374151')
        for _ in range(6):
            d.add_paragraph()
        self.tableau([[self.t['reference'], reference], [self.t['version'], version], [self.t['statut'], statut]], largeurs=(4, 12), entete=False)
        d.add_page_break()

    def _pied(self, titre, version):
        pied = self.d.sections[0].footer.paragraphs[0]
        pied.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = pied.add_run(f"{titre} — {version}  |  {self.t['page']} ")
        r.font.size = Pt(8.5)
        _champ(pied, 'PAGE')
        for run in pied.runs:
            run.font.size = Pt(8.5)

    # -- contenu ------------------------------------------------------------
    def sommaire(self):
        titre = self.d.add_paragraph()
        r = titre.add_run(self.t['sommaire'])
        r.bold, r.font.size, r.font.color.rgb = True, Pt(16), RGBColor.from_string(VERT)
        _champ(self.d.add_paragraph(), 'TOC \\o "1-2" \\h \\z \\u')
        p = self.d.add_paragraph()
        r = p.add_run(self.t['aide_sommaire'])
        r.italic, r.font.size = True, Pt(8.5)
        self.d.add_page_break()

    def h1(self, texte, numero=True):
        return self.d.add_heading(texte, level=1)

    def h2(self, texte):
        return self.d.add_heading(texte, level=2)

    def h3(self, texte):
        return self.d.add_heading(texte, level=3)

    def p(self, texte, gras=False, italique=False):
        para = self.d.add_paragraph()
        self._runs(para, texte, gras, italique)
        return para

    def _runs(self, para, texte, gras=False, italique=False):
        # **gras** et `code` en ligne
        import re
        for morceau in re.split(r'(\*\*[^*]+\*\*|`[^`]+`)', texte):
            if not morceau:
                continue
            if morceau.startswith('**'):
                r = para.add_run(morceau[2:-2])
                r.bold = True
            elif morceau.startswith('`'):
                r = para.add_run(morceau[1:-1])
                r.font.name, r.font.size = 'Consolas', Pt(9.5)
                r.font.color.rgb = RGBColor.from_string('1F2937')
            else:
                r = para.add_run(morceau)
                r.bold = gras or None
            if italique:
                r.italic = True

    def puces(self, elements, numerotees=False):
        for i, e in enumerate(elements, 1):
            if numerotees:
                # Numérotation écrite en dur : la liste numérotée de Word ne redémarre pas à 1 d'une liste à l'autre.
                para = self.d.add_paragraph()
                para.paragraph_format.left_indent = Cm(0.9)
                para.paragraph_format.first_line_indent = Cm(-0.6)
                para.add_run(f'{i}.  ')
            else:
                para = self.d.add_paragraph(style='List Bullet')
            para.paragraph_format.space_after = Pt(3)
            self._runs(para, e)

    def code(self, texte):
        for ligne in texte.strip('\n').split('\n'):
            para = self.d.add_paragraph()
            para.paragraph_format.space_after = Pt(0)
            para.paragraph_format.left_indent = Cm(0.5)
            r = para.add_run(ligne or ' ')
            r.font.name, r.font.size = 'Consolas', Pt(9)
            ppr = para._p.get_or_add_pPr()
            ombre = OxmlElement('w:shd')
            ombre.set(qn('w:val'), 'clear')
            ombre.set(qn('w:fill'), GRIS)
            ppr.append(ombre)
        self.d.add_paragraph().paragraph_format.space_after = Pt(2)

    def encadre(self, titre, texte, couleur='FFF7E0'):
        t = self.d.add_table(rows=1, cols=1)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        c = t.cell(0, 0)
        _ombrer(c, couleur)
        c.paragraphs[0].text = ''
        r = c.paragraphs[0].add_run(titre + '  ')
        r.bold = True
        self._runs(c.paragraphs[0], texte)
        self.d.add_paragraph().paragraph_format.space_after = Pt(2)

    def tableau(self, lignes, entete=True, largeurs=None, taille=9.5):
        n = len(lignes[0])
        t = self.d.add_table(rows=len(lignes), cols=n)
        t.style = 'Table Grid'
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        if largeurs:
            t.autofit = False
            for j, lg in enumerate(largeurs):
                t.columns[j].width = Cm(lg)
        for i, ligne in enumerate(lignes):
            for j, val in enumerate(ligne):
                c = t.cell(i, j)
                c.paragraphs[0].text = ''
                para = c.paragraphs[0]
                para.paragraph_format.space_after = Pt(1)
                self._runs(para, str(val))
                for r in para.runs:
                    r.font.size = Pt(taille)
                if entete and i == 0:
                    _ombrer(c, VERT)
                    for r in para.runs:
                        r.bold = True
                        r.font.color.rgb = RGBColor(255, 255, 255)
                elif not entete and j == 0:
                    _ombrer(c, GRIS)
                    for r in para.runs:
                        r.bold = True
                if largeurs:
                    c.width = Cm(largeurs[j])
        if entete:
            tr_pr = t.rows[0]._tr.get_or_add_trPr()
            h = OxmlElement('w:tblHeader')
            h.set(qn('w:val'), 'true')
            tr_pr.append(h)
        self.d.add_paragraph().paragraph_format.space_after = Pt(2)
        return t

    def image(self, chemin, largeur_cm=15.8, legende=None):
        para = self.d.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.keep_with_next = bool(legende)
        para.paragraph_format.space_after = Pt(2)
        para.add_run().add_picture(chemin, width=Cm(largeur_cm))
        if legende:
            lg = self.d.add_paragraph()
            lg.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = lg.add_run(legende)
            r.italic, r.font.size = True, Pt(9)
            r.font.color.rgb = RGBColor.from_string('6B7280')

    def saut(self):
        self.d.add_page_break()

    def enregistrer(self, chemin):
        self.d.save(chemin)
