import type { ReactNode } from "react";

// Die Seite einer Prompting-Anleitung neben der Leiste: eine breite, mittige Textspalte.
//
// Der Abstand nach oben liegt IM Artikel. So beginnt das erste Element der Seite ganz oben in der Spalte, und Next
// scrollt nach einem Kapitelwechsel bis dahin zurück, statt den Kapitelkopf unter dem festen Kopf der Website
// (64 px, dazu 18 px Wasserkante) stehen zu lassen. Ab `lg` bringt er den Kopf darunter, mit sichtbar Luft; darunter
// liegt über der Spalte der Balken "Contents", dort reicht weniger. Der Scroll-Abstand (scroll-mt) lässt Next und den
// Skip-Link auch dort ganz nach oben zielen: ohne ihn blieben 31 px Rest stehen und der Kopf klebte am Balken.
export function GuideArticle({ children }: { children: ReactNode }) {
  return (
    <article
      id="main-content"
      tabIndex={-1}
      className="scroll-mt-14 px-6 pb-24 pt-10 focus:outline-hidden md:px-8 lg:px-10 lg:pt-36"
    >
      <div className="mx-auto max-w-4xl">{children}</div>
    </article>
  );
}
