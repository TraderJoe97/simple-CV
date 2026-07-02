"use client"

import { useState } from "react"
import { jsPDF } from "jspdf"
import html2canvas from "html2canvas"
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx"
import cvData from "@/data/cv-data.json"

// ─── Colour palette matching the CV design ────────────────────────────────────
const C = {
  blue: "2563EB",
  dark: "1E293B",
  gray: "64748B",
  lightGray: "94A3B8",
  body: "4B5563",
  border: "E5E7EB",
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sectionHeading(label: string): Paragraph {
  return new Paragraph({
    spacing: { before: 260, after: 100 },
    border: {
      bottom: { color: C.border, space: 2, style: BorderStyle.SINGLE, size: 6 },
    },
    children: [
      new TextRun({
        text: label.toUpperCase(),
        bold: true,
        size: 24,
        color: C.blue,
        font: "Calibri",
      }),
    ],
  })
}

/** A table cell with no visible borders */
function ghostCell(children: Paragraph[], widthPct: number): TableCell {
  return new TableCell({
    children,
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE, size: 0 },
      bottom: { style: BorderStyle.NONE, size: 0 },
      left: { style: BorderStyle.NONE, size: 0 },
      right: { style: BorderStyle.NONE, size: 0 },
    },
  })
}

function hyperlink(text: string, url: string): ExternalHyperlink {
  return new ExternalHyperlink({
    link: url,
    children: [
      new TextRun({
        text,
        size: 20,
        color: C.blue,
        underline: {},
        font: "Calibri",
      }),
    ],
  })
}

// ─── Component ────────────────────────────────────────────────────────────────

export function DownloadButton() {
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [isGeneratingDOCX, setIsGeneratingDOCX] = useState(false)

  // ── PDF (unchanged original logic) ──────────────────────────────────────────
  const generatePDF = async () => {
    setIsGeneratingPDF(true)
    try {
      const cvElement = document.querySelector(".cv-paper") as HTMLElement
      if (!cvElement) throw new Error("CV element not found")

      cvElement.classList.add("pdf-mode")

      const a4Width = 210
      const a4Height = 297

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })

      const canvas = await html2canvas(cvElement, {
        scale: 2,
        useCORS: true,
        logging: false,
        windowWidth: 1000,
        onclone: (document) => {
          const clonedElement = document.querySelector(".cv-paper") as HTMLElement
          if (clonedElement) {
            const skillsGrid = clonedElement.querySelector(".skills-grid") as HTMLElement
            if (skillsGrid) {
              skillsGrid.style.display = "grid"
              skillsGrid.style.gridTemplateColumns = "repeat(4, 1fr)"
            }
            const links = clonedElement.querySelectorAll("a")
            links.forEach((link) => {
              link.classList.add("pdf-link")
              link.setAttribute("data-href", link.getAttribute("href") || "")
              if (!link.querySelector(".link-indicator")) {
                const indicator = document.createElement("span")
                indicator.className = "link-indicator"
                indicator.textContent = " 🔗"
                link.appendChild(indicator)
              }
            })
          }
        },
      })

      cvElement.classList.remove("pdf-mode")

      const imgData = canvas.toDataURL("image/jpeg", 1.0)
      const imgWidth = a4Width
      const imgHeight = (canvas.height * a4Width) / canvas.width

      pdf.addImage(imgData, "JPEG", 0, 0, imgWidth, Math.min(imgHeight, a4Height))

      const links = cvElement.querySelectorAll("a")
      links.forEach((link) => {
        const href = link.getAttribute("href")
        if (!href) return
        const rect = link.getBoundingClientRect()
        const cvRect = cvElement.getBoundingClientRect()
        const x = (rect.left - cvRect.left) * (imgWidth / cvRect.width)
        const y = (rect.top - cvRect.top) * (imgHeight / cvRect.height)
        const width = rect.width * (imgWidth / cvRect.width)
        const height = rect.height * (imgHeight / cvRect.height)
        pdf.link(x, y, width, height, { url: href })
      })

      pdf.save("joseph-monakedi-cv.pdf")
    } catch (error) {
      console.error("Error generating PDF:", error)
      alert("There was an error generating the PDF. Please try again.")
    } finally {
      setIsGeneratingPDF(false)
    }
  }

  // ── DOCX ────────────────────────────────────────────────────────────────────
  const generateDOCX = async () => {
    setIsGeneratingDOCX(true)
    try {
      const children: (Paragraph | Table)[] = []

      // ── Profile ─────────────────────────────────────────────────────────────
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 60 },
          children: [
            new TextRun({
              text: cvData.profile.name,
              bold: true,
              size: 56,
              color: C.dark,
              font: "Calibri",
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 60 },
          children: [
            new TextRun({ text: cvData.profile.title, size: 26, color: C.gray, font: "Calibri" }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: `📍  ${cvData.profile.location}`,
              size: 20,
              color: C.lightGray,
              font: "Calibri",
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 140 },
          children: [
            new TextRun({
              text: cvData.profile.branding,
              bold: true,
              size: 26,
              color: C.dark,
              font: "Calibri",
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({ text: cvData.profile.about, size: 20, color: C.body, font: "Calibri" }),
          ],
        })
      )

      // ── Contact ─────────────────────────────────────────────────────────────
      children.push(sectionHeading("Contact"))

      const makeContactParagraph = (item: (typeof cvData.contact)[number]): Paragraph => {
        const label = item.type.charAt(0).toUpperCase() + item.type.slice(1) + ":  "
        if (item.link) {
          return new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: label, bold: true, size: 20, color: C.dark, font: "Calibri" }),
              hyperlink(item.value, item.link),
            ],
          })
        }
        return new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({ text: label, bold: true, size: 20, color: C.dark, font: "Calibri" }),
            new TextRun({ text: item.value, size: 20, color: C.body, font: "Calibri" }),
          ],
        })
      }

      const contactRows: TableRow[] = []
      for (let i = 0; i < cvData.contact.length; i += 2) {
        const left = cvData.contact[i]
        const right = cvData.contact[i + 1]
        contactRows.push(
          new TableRow({
            children: [
              ghostCell([makeContactParagraph(left)], 50),
              ghostCell(right ? [makeContactParagraph(right)] : [new Paragraph("")], 50),
            ],
          })
        )
      }

      children.push(
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: contactRows })
      )

      // ── Skills ──────────────────────────────────────────────────────────────
      children.push(sectionHeading("Skills"))

      const skillCells = cvData.skills.map((category) =>
        ghostCell(
          [
            new Paragraph({
              spacing: { after: 60 },
              children: [
                new TextRun({ text: category.category, bold: true, size: 20, color: C.dark, font: "Calibri" }),
              ],
            }),
            ...category.items.map(
              (skill) =>
                new Paragraph({
                  spacing: { after: 20 },
                  children: [
                    new TextRun({ text: "•  ", size: 20, color: C.blue, font: "Calibri" }),
                    new TextRun({ text: skill, size: 18, color: C.body, font: "Calibri" }),
                  ],
                })
            ),
          ],
          25
        )
      )

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [new TableRow({ children: skillCells })],
        })
      )

      // ── Education ───────────────────────────────────────────────────────────
      children.push(sectionHeading("Education"))

      cvData.education.forEach((edu) => {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 40 },
            children: [
              new TextRun({ text: edu.degree, bold: true, size: 22, color: C.dark, font: "Calibri" }),
              new TextRun({ text: `   •   ${edu.period}`, size: 20, color: C.gray, font: "Calibri" }),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: edu.institution, size: 20, color: C.gray, font: "Calibri" }),
              ...(edu.status
                ? [
                    new TextRun({
                      text: `   (${edu.status})`,
                      size: 18,
                      color: C.lightGray,
                      italics: true,
                      font: "Calibri",
                    }),
                  ]
                : []),
            ],
          })
        )
      })

      // ── Certifications ──────────────────────────────────────────────────────
      children.push(sectionHeading("Certifications"))

      cvData.certifications.forEach((cert) => {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 60 },
            children: [
              new TextRun({ text: "•  ", size: 20, color: C.blue, font: "Calibri" }),
              new TextRun({ text: cert.title, bold: true, size: 20, color: C.dark, font: "Calibri" }),
              new TextRun({ text: "   —   ", size: 20, color: C.gray, font: "Calibri" }),
              hyperlink("View Certification", cert.link),
            ],
          })
        )
      })

      // ── Projects ────────────────────────────────────────────────────────────
      children.push(sectionHeading("Projects"))

      cvData.projects.forEach((project) => {
        const linkChildren: (TextRun | ExternalHyperlink)[] = [
          new TextRun({ text: "Links:  ", bold: true, size: 18, color: C.gray, font: "Calibri" }),
        ]
        project.links.forEach((link, idx) => {
          if (idx > 0) {
            linkChildren.push(new TextRun({ text: "   |   ", size: 18, color: C.gray, font: "Calibri" }))
          }
          linkChildren.push(hyperlink(link.text, link.url))
        })

        children.push(
          new Paragraph({
            spacing: { before: 120, after: 40 },
            children: [
              new TextRun({ text: project.title, bold: true, size: 22, color: C.dark, font: "Calibri" }),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: project.description, size: 20, color: C.body, font: "Calibri" }),
            ],
          }),
          new Paragraph({ spacing: { after: 80 }, children: linkChildren })
        )
      })

      // ── Assemble & download ─────────────────────────────────────────────────
      const doc = new Document({
        sections: [
          {
            properties: {
              page: { margin: { top: 720, right: 900, bottom: 720, left: 900 } },
            },
            children,
          },
        ],
      })

      const blob = await Packer.toBlob(doc)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "joseph-monakedi-cv.docx"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error generating DOCX:", error)
      alert("There was an error generating the DOCX. Please try again.")
    } finally {
      setIsGeneratingDOCX(false)
    }
  }

  return (
    <div className="download-buttons">
      <button
        className="download-button pdf-btn"
        onClick={generatePDF}
        disabled={isGeneratingPDF || isGeneratingDOCX}
      >
        <i className="fas fa-file-pdf"></i>
        {isGeneratingPDF ? "Generating…" : "PDF"}
      </button>
      <button
        className="download-button docx-btn"
        onClick={generateDOCX}
        disabled={isGeneratingPDF || isGeneratingDOCX}
      >
        <i className="fas fa-file-word"></i>
        {isGeneratingDOCX ? "Generating…" : "Word"}
      </button>
    </div>
  )
}
