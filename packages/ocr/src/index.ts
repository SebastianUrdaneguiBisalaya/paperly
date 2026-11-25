/**
 * `@paperly/ocr`: vision-model reading for what pdf.js cannot read. Scanned or
 * unreadable pages become `@paperly/blocks` blocks ({@link pageToBlocks}) and
 * figures get a text description ({@link describeFigure}). Images always go to
 * the provider by presigned URL, never as bytes, and every call returns its
 * token usage so it can be costed and recorded. Errors are returned, never thrown.
 *
 * @example
 * ```ts
 * import { computeCost, fromLanguageModelUsage, languageModel, selectModel } from '@paperly/ai';
 * import { pageToBlocks } from '@paperly/ocr';
 *
 * const selected = await selectModel('vision');
 * if (!selected.ok) return selected;
 * const model = languageModel(selected.data);
 * if (!model.ok) return model;
 *
 * const page = await pageToBlocks({ imageUrl: presignedGetUrl, model: model.data, page: 3 });
 * if (!page.ok) return page; // page.error.usage holds tokens spent on invalid output
 * const cost = computeCost(selected.data, fromLanguageModelUsage(page.data.usage));
 * ```
 *
 * @packageDocumentation
 */

export { OcrError, type OcrErrorCode, type OcrErrorOptions, type OcrFailure, type OcrResult, type OcrSuccess } from './errors';
export { type DescribeFigureInput, describeFigure, type FigureDescription } from './figures/describe-figure';
export { type PageBlocks, type PageToBlocksInput, pageToBlocks } from './pages/page-to-blocks';
