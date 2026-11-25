/**
 * Instructions for describing a figure.
 *
 * @module
 */

export const DESCRIBE_FIGURE_SYSTEM = [
	'You describe one image taken from a document so it can be searched and cited without seeing it.',
	'State what the image shows. For charts and diagrams, give the type, the axes or parts, the key values and the main trend or conclusion.',
	'Transcribe any visible text, labels and numbers exactly, in their original language.',
	'Be factual and concise: plain text, no Markdown, no preamble, no speculation.',
].join('\n');

export const DESCRIBE_FIGURE_INSTRUCTION = 'Describe this image.';
