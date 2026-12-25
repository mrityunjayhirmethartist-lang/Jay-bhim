import React from 'react';
import privacyPolicyData from '../data/privacyPolicyData.json';
import { LEGAL_CONTACTS } from '../data/emailDirectory';

type TextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
};

type ListChild = {
  runs: TextRun[];
};

type ListItem = {
  runs: TextRun[];
  children: ListChild[];
};

type FlowBlock =
  | { type: 'h2'; id: string; text: string }
  | { type: 'h3'; id: string; text: string }
  | { type: 'p'; runs: TextRun[] }
  | { type: 'ul'; items: ListItem[] };

type TableCell = {
  heading: string | null;
  items: TextRun[][];
  paragraphs: TextRun[][];
};

type TocChild = {
  text: string;
  anchor?: string;
};

type TocItem = {
  text: string;
  anchor?: string;
  children: TocChild[];
};

type PrivacyPolicyDoc = {
  eyebrow: string;
  title: string;
  effectiveDate: string;
  introParagraphs: TextRun[][];
  toc: {
    heading: string;
    items: TocItem[];
  };
  blocksBeforeTable: FlowBlock[];
  dataTable: {
    headers: string[];
    rows: TableCell[][];
  };
  blocksAfterTable: FlowBlock[];
};

const policy = privacyPolicyData as PrivacyPolicyDoc;

const renderRuns = (runs: TextRun[]) =>
  runs.map((run, idx) => {
    const className = [
      run.bold ? 'font-bold' : '',
      run.italic ? 'italic' : '',
    ]
      .filter(Boolean)
      .join(' ');

    if (!className) {
      return <React.Fragment key={idx}>{run.text}</React.Fragment>;
    }
    return (
      <span key={idx} className={className}>
        {run.text}
      </span>
    );
  });

const renderBlock = (block: FlowBlock, idx: number) => {
  switch (block.type) {
    case 'h2':
      return (
        <h2
          key={idx}
          id={block.id}
          className="mt-10 mb-3 pb-2 border-b border-slate-300 font-sans text-lg sm:text-xl font-bold text-slate-950 scroll-mt-6"
        >
          {block.text}
        </h2>
      );
    case 'h3':
      return (
        <h3
          key={idx}
          id={block.id}
          className="mt-7 mb-2.5 font-sans text-base font-bold text-slate-900 scroll-mt-6"
        >
          {block.text}
        </h3>
      );
    case 'p':
      return (
        <p key={idx} className="mb-4 text-[15px] leading-[1.7] text-slate-800 break-words">
          {renderRuns(block.runs)}
        </p>
      );
    case 'ul':
      return (
        <ul key={idx} className="mb-5 pl-5 sm:pl-6 list-disc space-y-2 text-[15px] leading-[1.68] text-slate-800">
          {block.items.map((item, itemIdx) => (
            <li key={itemIdx} className="break-words">
              {renderRuns(item.runs)}
              {item.children.length > 0 && (
                <ul className="mt-2 pl-5 list-[circle] space-y-1.5">
                  {item.children.map((child, childIdx) => (
                    <li key={childIdx} className="break-words">
                      {renderRuns(child.runs)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      );
  }
};

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-6 px-3 sm:py-12 sm:px-6">
      <main className="max-w-4xl mx-auto bg-white shadow-sm border border-slate-200 px-5 py-8 sm:px-12 sm:py-14 font-serif">
        <header className="pb-5 mb-6 border-b-2 border-slate-900">
          <div className="font-sans text-[11px] font-bold tracking-[0.18em] uppercase text-slate-700 mb-2">
            {policy.eyebrow}
          </div>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            {policy.title}
          </h1>
          <p className="mt-2 text-sm italic text-slate-600">
            {policy.effectiveDate}
          </p>
        </header>

        <section aria-label="Introduction">
          {policy.introParagraphs.map((runs, idx) => (
            <p key={idx} className="mb-4 text-[15px] leading-[1.7] text-slate-800">
              {renderRuns(runs)}
            </p>
          ))}
        </section>

        <nav
          aria-label={policy.toc.heading}
          className="my-7 p-5 sm:p-6 bg-slate-50 border border-slate-200 border-l-4 border-l-slate-900"
        >
          <div className="font-sans text-sm sm:text-base font-bold text-slate-950 mb-3">
            {policy.toc.heading}
          </div>
          <ul className="pl-5 list-disc space-y-1.5 text-[14px] sm:text-[15px] leading-relaxed text-slate-800">
            {policy.toc.items.map((item, idx) => (
              <li key={idx}>
                {item.anchor ? (
                  <a href={`#${item.anchor}`} className="hover:underline text-slate-900">
                    {item.text}
                  </a>
                ) : (
                  <span>{item.text}</span>
                )}
                {item.children.length > 0 && (
                  <ul className="mt-1.5 pl-5 list-[circle] space-y-1">
                    {item.children.map((child, childIdx) => (
                      <li key={childIdx}>
                        {child.anchor ? (
                          <a href={`#${child.anchor}`} className="hover:underline text-slate-800">
                            {child.text}
                          </a>
                        ) : (
                          <span>{child.text}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <article>
          {policy.blocksBeforeTable.map((block, idx) => renderBlock(block, idx))}

          <div className="my-6 -mx-2 sm:mx-0 overflow-x-auto px-2 sm:px-0">
            <table className="w-full min-w-[680px] border-collapse border border-slate-300 font-sans text-[13px] leading-[1.5]">
              <thead>
                <tr className="bg-[#11192c] text-white">
                  {policy.dataTable.headers.map((header, idx) => (
                    <th
                      key={idx}
                      scope="col"
                      className="w-1/3 p-3.5 text-left font-bold align-top border border-[#11192c]"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {policy.dataTable.rows.map((row, rowIdx) => (
                  <tr key={rowIdx} className="bg-white">
                    {row.map((cell, colIdx) => (
                      <td
                        key={colIdx}
                        className="w-1/3 p-3.5 align-top border border-slate-300 text-slate-800 break-words"
                      >
                        {cell.heading && (
                          <div className="font-bold text-slate-950 mb-1.5">
                            {cell.heading}
                          </div>
                        )}
                        {cell.items.length > 0 && (
                          <ul className="pl-4 list-disc space-y-1">
                            {cell.items.map((itemRuns, itemIdx) => (
                              <li key={itemIdx}>{renderRuns(itemRuns)}</li>
                            ))}
                          </ul>
                        )}
                        {cell.paragraphs.map((pRuns, pIdx) => (
                          <p key={pIdx} className={pIdx > 0 ? 'mt-2' : ''}>
                            {renderRuns(pRuns)}
                          </p>
                        ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {policy.blocksAfterTable.map((block, idx) => renderBlock(block, idx))}

          <section
            aria-label="Privacy and Legal Contacts"
            className="mt-10 pt-6 border-t-2 border-slate-900 font-sans space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Official Privacy &amp; Legal Contacts
              </h2>
              <p className="text-sm text-slate-700 mt-1">
                Please direct privacy requests, legal enquiries, copyright matters, and DMCA notices to the appropriate departmental email address below:
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {LEGAL_CONTACTS.map((item) => (
                <div
                  key={item.email}
                  className="p-3.5 rounded border border-slate-300 bg-slate-50 space-y-1"
                >
                  <div className="font-bold text-slate-950">{item.label}</div>
                  <a
                    href={`mailto:${item.email}`}
                    className="font-mono text-xs sm:text-sm text-blue-700 hover:underline break-all block"
                  >
                    {item.email}
                  </a>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </article>
      </main>
    </div>
  );
};
