declare module '*/foliate-js/view.js' {
  export function makeBook(file: File | string): Promise<any>;
  export class ResponseError extends Error {}
  export class NotFoundError extends Error {}
  export class UnsupportedTypeError extends Error {}
}

declare module '*/foliate-js/overlayer.js' {
  export class Overlayer {
    static highlight(rects: any[], options?: { color?: string }): SVGElement;
    static underline(rects: any[], options?: { color?: string }): SVGElement;
    static squiggly(rects: any[], options?: { color?: string }): SVGElement;
    static outline(rects: any[], options?: { color?: string }): SVGElement;
  }
}

declare module '*/foliate-js/epubcfi.js';
