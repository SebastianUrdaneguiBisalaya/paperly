/**
 * Checks the files a user picks before any request, so the plan limits are
 * explained instead of failing on the server (which still checks them).
 *
 * @module
 */

/** Content types the documents pipeline reads. Mirrors `DOCUMENT_CONTENT_TYPES` of `@paperly/documents`, which is not client-safe. */
export const DOCUMENT_CONTENT_TYPES = ['application/pdf'] as const;

/** Why a picked file is not uploaded. */
export type FileRejection = 'unsupported_type' | 'too_large' | 'document_limit';

/** The plan limits a pick is checked against. */
export interface UploadLimits {
	/** Documents of the workspace, including the uploads in progress. */
	readonly documentCount: number;
	readonly maxBytesPerFile: number;
	readonly maxDocuments: number;
}

/** The minimum of a `File` the check reads. */
export interface PickedFile {
	readonly name: string;
	readonly size: number;
	readonly type: string;
}

/** The files to upload and the ones left out, with why. */
export interface FileCheck<TFile extends PickedFile> {
	readonly accepted: readonly TFile[];
	readonly rejected: readonly { readonly file: TFile; readonly reason: FileRejection }[];
}

/**
 * Splits a pick into the files to upload and the rejected ones: unsupported
 * type, over the plan's size per file, or past the plan's document limit (the
 * first files in the pick take the free slots).
 *
 * @param files - The picked files, in order.
 * @param limits - The plan limits and the current document count.
 */
export function checkFiles<TFile extends PickedFile>(files: readonly TFile[], limits: UploadLimits): FileCheck<TFile> {
	const accepted: TFile[] = [];
	const rejected: { file: TFile; reason: FileRejection }[] = [];
	let slots = Math.max(0, limits.maxDocuments - limits.documentCount);
	for (const file of files) {
		if (!DOCUMENT_CONTENT_TYPES.some(type => type === file.type)) rejected.push({ file, reason: 'unsupported_type' });
		else if (file.size > limits.maxBytesPerFile) rejected.push({ file, reason: 'too_large' });
		else if (slots === 0) rejected.push({ file, reason: 'document_limit' });
		else {
			accepted.push(file);
			slots -= 1;
		}
	}
	return { accepted, rejected };
}
