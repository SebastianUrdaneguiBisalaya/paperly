'use client';

import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Avatar, AvatarFallback } from '@paperly/ui/components/avatar';
import { Bubble, BubbleContent } from '@paperly/ui/components/bubble';
import { Button } from '@paperly/ui/components/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@paperly/ui/components/input-group';
import { Kbd } from '@paperly/ui/components/kbd';
import { Marker, MarkerContent, MarkerIcon } from '@paperly/ui/components/marker';
import { Message, MessageContent, MessageGroup } from '@paperly/ui/components/message';
import { Progress, ProgressLabel } from '@paperly/ui/components/progress';
import { Separator } from '@paperly/ui/components/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@paperly/ui/components/table';
import { Tabs, TabsList, TabsTrigger } from '@paperly/ui/components/tabs';
import { Trace, TraceIcon, TraceLine, TraceTitle } from '@paperly/ui/components/trace';
import { cn } from '@paperly/ui/lib/utils';
import {
	ArrowLeftIcon,
	ArrowUpIcon,
	CheckIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
	ChevronsUpDownIcon,
	DownloadIcon,
	FilesIcon,
	FileTextIcon,
	HistoryIcon,
	MessageSquareIcon,
	PanelLeftIcon,
	PlusIcon,
	SaveIcon,
	ScanIcon,
	SearchIcon,
	SparklesIcon,
	SquarePenIcon,
	XIcon,
} from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';

/** The mockup is drawn at this size and scaled to fit, so it looks the same on every screen. */
export const MOCKUP_WIDTH = 1440;
export const MOCKUP_HEIGHT = 860;

/** The two views the mockup can show: the workspace with its chat, or a report in its editor. */
export type MockupView = 'chat' | 'report';

// The classes of `@paperly/ui`'s sidebar pieces. The real `Sidebar` is fixed to the viewport, so the mockup copies
// its markup instead of rendering it.
const MENU_BUTTON = 'flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm [&_svg]:size-4 [&_svg]:shrink-0 [&>span:last-child]:truncate';
const GROUP_LABEL = 'flex h-8 shrink-0 items-center rounded-md px-2 font-medium text-sidebar-foreground/70 text-xs';
const GROUP_ACTION = 'absolute top-2 right-2 flex size-8 items-center justify-center rounded-[min(var(--radius-md),10px)] p-0 text-sidebar-foreground [&>svg]:size-4 [&>svg]:shrink-0';

// The example's numbers: the usage meters and the page the viewer shows.
const USAGE = { credits: { used: 84, max: 300 }, documents: { used: 3, max: 10 }, workspaces: { used: 1, max: 1 } } as const;
const PAGE = { current: 3, total: 6 } as const;

const initials = (name: string) =>
	name
		.split(' ')
		.map(part => part.charAt(0))
		.join('')
		.slice(0, 2)
		.toUpperCase();

function MenuButton({ children, active, className }: { readonly children: ReactNode; readonly active?: boolean; readonly className?: string }) {
	return <div className={cn(MENU_BUTTON, 'h-8', active && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground', className)}>{children}</div>;
}

function UsageMeter({ label, used, max }: { readonly label: string; readonly used: number; readonly max: number }) {
	const { t } = useTranslation();
	return (
		<Progress className='gap-2 [&_[data-slot=progress-track]]:bg-sidebar-foreground/15' value={Math.round((used / max) * 100)}>
			<ProgressLabel className='text-xs'>{label}</ProgressLabel>
			<span className='ms-auto text-muted-foreground text-xs tabular-nums'>{t('app.usage.value', { max, used })}</span>
		</Progress>
	);
}

function SidebarMock({ view }: { readonly view: MockupView }) {
	const { t } = useTranslation();
	const workspace = t('landing.mock.workspace');
	const user = { name: t('landing.mock.user.name'), email: t('landing.mock.user.email') };
	const chats = [t('landing.mock.chats.exit'), t('landing.mock.chats.sublet'), t('landing.mock.chats.deposit'), t('landing.mock.chats.access')];
	const reports = [t('landing.mock.reports.exit'), t('landing.mock.reports.rules')];
	return (
		<div className='flex h-full w-64 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground'>
			{/* Header: brand, workspace switcher, search */}
			<div className='flex flex-col gap-2 p-2'>
				<div className='flex h-10 items-center justify-between gap-2 ps-2'>
					<div className='flex min-w-0 items-center gap-2'>
						<Image alt='' className='shrink-0 dark:invert' height={24} src='/paperly-logo.png' width={24} />
						<span className='font-heading font-semibold text-base tracking-tight'>Paperly</span>
					</div>
					<Button className='size-8' size='icon-sm' tabIndex={-1} variant='ghost'>
						<PanelLeftIcon />
					</Button>
				</div>
				<div className={cn(MENU_BUTTON, 'h-12 border border-sidebar-border')}>
					<span className='flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground font-semibold text-background text-sm'>{workspace.charAt(0).toUpperCase()}</span>
					<span className='flex-1 truncate font-medium'>{workspace}</span>
					<ChevronsUpDownIcon className='ms-auto size-4' />
				</div>
				<MenuButton>
					<SearchIcon />
					<span className='flex-1'>{t('app.search.open')}</span>
					<Kbd>⌘K</Kbd>
				</MenuButton>
			</div>

			{/* Content: documents, chats, reports */}
			<div className='flex min-h-0 flex-1 flex-col gap-2 overflow-hidden'>
				<div className='relative flex w-full min-w-0 shrink-0 flex-col p-2'>
					<MenuButton>
						<FilesIcon />
						<span>{t('app.sidebar.documents')}</span>
					</MenuButton>
				</div>
				<div className='relative flex min-h-0 w-full min-w-0 flex-1 basis-0 flex-col p-2'>
					<div className={GROUP_LABEL}>{t('app.sidebar.chats')}</div>
					<span className={GROUP_ACTION}>
						<SquarePenIcon />
					</span>
					<div className='flex w-full min-w-0 flex-col gap-1'>
						{chats.map((title, index) => (
							<MenuButton active={view === 'chat' && index === 0} key={title}>
								<MessageSquareIcon />
								<span className='truncate'>{title}</span>
							</MenuButton>
						))}
					</div>
				</div>
				<div className='relative flex min-h-0 w-full min-w-0 flex-1 basis-0 flex-col p-2'>
					<div className={GROUP_LABEL}>{t('app.sidebar.reports')}</div>
					<span className={GROUP_ACTION}>
						<PlusIcon />
					</span>
					<div className='flex w-full min-w-0 flex-col gap-1'>
						{reports.map((title, index) => (
							<MenuButton active={view === 'report' && index === 0} key={title}>
								<FileTextIcon />
								<span className='truncate'>{title}</span>
							</MenuButton>
						))}
					</div>
				</div>
			</div>

			{/* Footer: usage and the user menu */}
			<div className='flex flex-col gap-2 p-2'>
				<div className='flex flex-col gap-3 rounded-md px-2 py-1.5'>
					<UsageMeter label={t('app.credits.label')} {...USAGE.credits} />
					<UsageMeter label={t('app.usage.documents')} {...USAGE.documents} />
					<UsageMeter label={t('app.usage.workspaces')} {...USAGE.workspaces} />
				</div>
				<Separator className='bg-sidebar-border' />
				<div className={cn(MENU_BUTTON, 'h-12 border border-sidebar-border')}>
					<Avatar className='size-8'>
						<AvatarFallback>{initials(user.name)}</AvatarFallback>
					</Avatar>
					<div className='grid flex-1 text-start text-sm leading-tight'>
						<span className='truncate font-medium'>{user.name}</span>
						<span className='truncate text-muted-foreground text-xs'>{user.email}</span>
					</div>
					<ChevronsUpDownIcon className='ms-auto size-4' />
				</div>
			</div>
		</div>
	);
}

function Clause({ heading, text }: { readonly heading: string; readonly text: string }) {
	return (
		<>
			<p className='font-bold'>{heading}</p>
			<p className='mb-4 text-justify'>{text}</p>
		</>
	);
}

/** A page of the lease as the viewer draws it: the PDF page, the cited block highlighted and a text selection. */
function PdfPageMock() {
	const { t } = useTranslation();
	return (
		<div className='mx-auto w-full max-w-4xl'>
			{/* Taller than the viewer, as a real page is: it is cut at the bottom like a page scrolled to its top. */}
			<div className='relative min-h-[64rem] bg-white px-16 pt-12 pb-16 font-serif text-[12.5px] text-neutral-900 leading-[1.65] shadow-sm'>
				<p className='mb-6 text-right text-[10px] text-neutral-500 italic'>{t('landing.mock.document.running')}</p>
				<p className='mb-4 text-justify'>{t('landing.mock.document.lead')}</p>
				<p className='font-bold'>{t('landing.mock.document.citedHeading')}</p>
				<div className='relative mb-4'>
					<p className='text-justify'>{t('landing.mock.document.citedText')}</p>
					<div className='pointer-events-none absolute -inset-x-1 -inset-y-0.5 origin-left rounded-sm bg-yellow-300/40 mix-blend-multiply ring-1 ring-yellow-500/60' data-m='highlight' />
				</div>
				<p className='font-bold'>{t('landing.mock.document.selectedHeading')}</p>
				<div className='relative mb-4'>
					<p className='text-justify'>
						<span className='bg-[#b3d4fc]' data-m='selection'>
							{t('landing.mock.document.selectedText')}
						</span>
					</p>
					<Button className='absolute top-full right-24 z-10 mt-1.5 shadow-md' data-m='ask' size='sm' tabIndex={-1}>
						<SparklesIcon />
						{t('app.viewer.askAi')}
					</Button>
				</div>
				<Clause heading={t('landing.mock.document.improvementsHeading')} text={t('landing.mock.document.improvementsText')} />
				<Clause heading={t('landing.mock.document.repairsHeading')} text={t('landing.mock.document.repairsText')} />
				<Clause heading={t('landing.mock.document.accessHeading')} text={t('landing.mock.document.accessText')} />
				<Clause heading={t('landing.mock.document.utilitiesHeading')} text={t('landing.mock.document.utilitiesText')} />
			</div>
		</div>
	);
}

function DocumentsPanelMock() {
	const { t } = useTranslation();
	const tabs = [t('landing.mock.documentName'), t('landing.mock.secondTab')];
	return (
		<div className='flex h-full min-h-0 min-w-0 flex-col' style={{ flexBasis: '55%' }}>
			{/* Tabs */}
			<div className='flex min-w-0 items-center gap-1 border-b'>
				<Tabs className='min-w-0 flex-1' value={tabs[0]}>
					<TabsList className='h-10 w-full justify-start overflow-hidden' variant='line'>
						{tabs.map(name => (
							<div className='flex w-44 shrink-0 items-center' key={name}>
								<TabsTrigger className='min-w-0 justify-start' tabIndex={-1} value={name}>
									<FileTextIcon />
									<span className='truncate'>{name}</span>
								</TabsTrigger>
								<Button size='icon-xs' tabIndex={-1} variant='ghost'>
									<XIcon />
								</Button>
							</div>
						))}
					</TabsList>
				</Tabs>
				<Button className='me-1' size='icon-sm' tabIndex={-1} variant='ghost'>
					<PlusIcon />
				</Button>
			</div>
			{/* Viewer */}
			<div className='flex h-full min-h-0 flex-col'>
				<div className='relative flex items-center justify-center gap-2 border-b py-1.5 text-muted-foreground text-sm'>
					<Button size='icon-sm' tabIndex={-1} variant='ghost'>
						<ChevronLeftIcon />
					</Button>
					<span className='tabular-nums'>{t('app.viewer.page', { count: PAGE.total, page: PAGE.current })}</span>
					<Button size='icon-sm' tabIndex={-1} variant='ghost'>
						<ChevronRightIcon />
					</Button>
					<Button className='absolute right-2' size='sm' tabIndex={-1} variant='ghost'>
						<ScanIcon />
						{t('app.viewer.selectArea')}
					</Button>
				</div>
				<div className='min-h-0 flex-1 overflow-hidden bg-muted/40 p-4'>
					<PdfPageMock />
				</div>
			</div>
		</div>
	);
}

/** The inline `[n]` citation of an answer. */
function Cite({ number }: { readonly number: number }) {
	return <span className='mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded bg-muted px-1 align-super font-medium text-[0.65rem] text-muted-foreground tabular-nums'>{number}</span>;
}

/** The sources under an answer: `[n] document · Page p`, as the app lists them. */
function Sources({ pages }: { readonly pages: readonly number[] }) {
	const { t } = useTranslation();
	const name = t('landing.mock.documentName');
	return (
		<div className='mt-2 flex flex-col gap-1'>
			<span className='font-medium text-muted-foreground text-xs'>{t('app.chat.citation.sources')}</span>
			{pages.map((page, index) => (
				<Marker key={page}>
					<MarkerIcon>
						<FileTextIcon />
					</MarkerIcon>
					<MarkerContent>
						[{index + 1}] {name} · {t('app.chat.citation.page', { page })}
					</MarkerContent>
				</Marker>
			))}
		</div>
	);
}

function UserMessage({ children, chip }: { readonly children: ReactNode; readonly chip?: string }) {
	return (
		<Message align='end' data-m='entry'>
			<div className='flex w-full min-w-0 flex-col items-end gap-1.5'>
				{chip ? (
					<div className='flex max-w-full flex-wrap justify-end gap-1.5'>
						<span className='inline-flex max-w-full items-center gap-1.5 rounded-md border bg-muted px-2 py-1 text-muted-foreground text-xs'>
							<FileTextIcon className='size-3.5 shrink-0' />
							<span className='min-w-0 truncate'>{chip}</span>
						</span>
					</div>
				) : null}
				<Bubble variant='secondary'>
					<BubbleContent className='whitespace-pre-wrap'>{children}</BubbleContent>
				</Bubble>
			</div>
		</Message>
	);
}

function ChatPanelMock() {
	const { t } = useTranslation();
	// The selection chip reads "document · p. 3 · 2 lines selected", as the app writes it.
	const chip = `${t('landing.mock.documentName')} · ${t('app.chat.selection.page', { page: PAGE.current })} · ${t('app.chat.selection.lines', { count: 2 })}`;
	return (
		<div className='flex h-full min-h-0 min-w-0 flex-1 flex-col'>
			{/* Scrolled to the latest message, as the chat follows the bottom. */}
			<div className='flex min-h-0 flex-1 flex-col justify-end overflow-hidden'>
				<MessageGroup className='mx-auto w-full max-w-3xl gap-6 p-4 text-sm'>
					<UserMessage>{t('landing.mock.question')}</UserMessage>
					<Message data-m='entry'>
						<MessageContent className='flex min-w-0 flex-col gap-2'>
							<div className='space-y-3'>
								<p>
									{t('landing.mock.answer.intro')}
									<Cite number={1} />:
								</p>
								<ul className='list-disc space-y-1 ps-5'>
									<li>{t('landing.mock.answer.step1')}</li>
									<li>{t('landing.mock.answer.step2')}</li>
								</ul>
								<p>
									{t('landing.mock.answer.outro')}
									<Cite number={2} />
									{t('landing.mock.answer.outroEnd')}
								</p>
							</div>
							<Sources pages={[3, 2]} />
						</MessageContent>
					</Message>
					<UserMessage chip={chip}>{t('landing.mock.followUp')}</UserMessage>
					<Message data-m='entry'>
						<MessageContent className='flex min-w-0 flex-col gap-2'>
							<p>
								{t('landing.mock.followUpAnswer')}
								<Cite number={1} />.
							</p>
							<Sources pages={[3]} />
						</MessageContent>
					</Message>
					<UserMessage>{t('landing.mock.reportAsk')}</UserMessage>
					<Message data-m='entry'>
						<MessageContent className='flex min-w-0 flex-col gap-2'>
							<Trace>
								<TraceLine>
									<TraceIcon>
										<FileTextIcon />
									</TraceIcon>
									<TraceTitle>{t('app.chat.report.create.done')}</TraceTitle>
									<Button size='xs' tabIndex={-1} variant='link'>
										{t('app.chat.report.open')}
									</Button>
								</TraceLine>
							</Trace>
						</MessageContent>
					</Message>
				</MessageGroup>
			</div>
			<div className='p-3'>
				<InputGroup>
					<InputGroupTextarea className='max-h-48 min-h-12' placeholder={t('app.chat.composer.placeholder')} readOnly tabIndex={-1} />
					<InputGroupAddon align='block-end' className='justify-end'>
						<InputGroupButton disabled size='icon-sm' tabIndex={-1} variant='default'>
							<ArrowUpIcon />
						</InputGroupButton>
					</InputGroupAddon>
				</InputGroup>
			</div>
		</div>
	);
}

/** A citation chip of a report, as the editor draws it. */
function ReportCite({ number }: { readonly number: number }) {
	return <span className='mx-0.5 inline-flex h-4 items-center rounded bg-muted px-1 align-super font-medium text-[0.65rem] text-muted-foreground'>{number}</span>;
}

/** The editor's slash menu items for a report (text and headings: tables and charts are not in it), in the editor's words. */
const SLASH_ITEMS = {
	en: ['Text', 'Heading 1', 'Heading 2', 'Heading 3'],
	es: ['Texto', 'Título 1', 'Título 2', 'Título 3'],
} as const;

/** A heading block, at the editor's default sizes (1.875rem, 1.5rem). */
function Heading({ level, children }: { readonly level: 1 | 2; readonly children: ReactNode }) {
	return level === 1 ? (
		<h2 className='font-bold text-[1.875rem] leading-tight'>{children}</h2>
	) : (
		<h3 className='mt-3 font-bold text-[1.5rem] leading-tight' data-m='report-block'>
			{children}
		</h3>
	);
}

/**
 * The report editor page: its header (back, title, save state, versions, export) and the document. One paragraph is
 * an AI change waiting to be kept; once kept, a new block gets a "/" and the slash menu opens, as when writing.
 */
function ReportViewMock() {
	const { t } = useTranslation();
	const locale = useLocale();
	return (
		<div className='flex h-full min-w-0 flex-1 flex-col'>
			<header className='flex items-center gap-2 px-3 py-2'>
				<Button size='icon-sm' tabIndex={-1} variant='ghost'>
					<ArrowLeftIcon />
				</Button>
				<h1 className='min-w-0 flex-1 truncate font-medium text-sm'>{t('landing.mock.reports.exit')}</h1>
				<span className='text-muted-foreground text-xs'>{t('app.reports.editor.saved')}</span>
				<Button disabled size='sm' tabIndex={-1}>
					<SaveIcon />
					{t('app.reports.editor.save')}
				</Button>
				<Button size='sm' tabIndex={-1} variant='outline'>
					<HistoryIcon />
					{t('app.reports.versions.open')}
				</Button>
				<Button size='sm' tabIndex={-1} variant='outline'>
					<DownloadIcon />
					{t('app.reports.panel.exportPdf')}
				</Button>
			</header>
			<div className='min-h-0 flex-1 overflow-hidden'>
				{/* The editor's blocks: 1.5rem of room for the drag handle, a 0.25rem gap between blocks. */}
				<div className='mx-auto w-full max-w-3xl px-4 py-8'>
					<div className='flex flex-col gap-1 ps-6 leading-relaxed'>
						<Heading level={1}>{t('landing.mock.reports.exit')}</Heading>
						<p data-m='report-block'>
							{t('landing.mock.report.intro')}
							<ReportCite number={1} />.
						</p>
						<Heading level={2}>{t('landing.mock.report.stepsHeading')}</Heading>
						{[t('landing.mock.report.step1'), t('landing.mock.report.step2'), t('landing.mock.report.step3')].map(step => (
							<p data-m='report-block' key={step}>
								{step}
								<ReportCite number={1} />
							</p>
						))}
						<Heading level={2}>{t('landing.mock.report.costsHeading')}</Heading>
						<div className='my-2' data-m='report-block'>
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>{t('landing.mock.report.concept')}</TableHead>
										<TableHead>{t('landing.mock.report.amount')}</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									<TableRow>
										<TableCell>{t('landing.mock.report.rent')}</TableCell>
										<TableCell className='tabular-nums'>{t('landing.mock.report.rentAmount')}</TableCell>
									</TableRow>
									<TableRow>
										<TableCell>{t('landing.mock.report.penalty')}</TableCell>
										<TableCell className='tabular-nums'>{t('landing.mock.report.penaltyAmount')}</TableCell>
									</TableRow>
								</TableBody>
							</Table>
						</div>
						<Heading level={2}>{t('landing.mock.report.depositHeading')}</Heading>
						{/* The paragraph the AI rewrote, marked as the editor marks a pending change, with its popover below. */}
						<div className='relative'>
							<p className='rounded bg-[color-mix(in_srgb,var(--primary)_8%,transparent)]' data-m='ai-block'>
								{t('landing.mock.report.deposit')}
								<ReportCite number={1} />
							</p>
							<div className='absolute top-full left-0 z-50 mt-2 flex w-fit gap-2 rounded-lg border bg-popover p-2 text-popover-foreground text-sm shadow-md' data-m='ai-popover'>
								<Button size='sm' tabIndex={-1} variant='outline'>
									<XIcon />
									{t('app.reports.editor.discard')}
								</Button>
								<Button data-m='ai-keep' size='sm' tabIndex={-1}>
									<CheckIcon />
									{t('app.reports.editor.keep')}
								</Button>
							</div>
						</div>
						{/* A new block with "/" typed, and the slash menu under it. */}
						<div className='relative opacity-0' data-m='slash-line'>
							<p>
								/<span className='ms-px inline-block h-[1.1em] w-px translate-y-[0.15em] bg-foreground' />
							</p>
							<div
								className='absolute top-full left-0 z-50 mt-1 min-w-56 rounded-lg border bg-popover p-1 text-popover-foreground text-sm opacity-0 shadow-[0_8px_24px_rgb(0_0_0/0.48)]'
								data-m='slash-menu'
							>
								{SLASH_ITEMS[locale].map((label, index) => (
									<div className='relative flex items-center gap-2 rounded-md px-2 py-1.5' key={label}>
										<span className={cn('absolute inset-0 rounded-md bg-accent', index > 0 && 'opacity-0')} data-m='slash-active' />
										<span className='relative'>{label}</span>
									</div>
								))}
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

/**
 * A static copy of the app at a fixed desktop size, with its own labels: the workspace view (sidebar, the open
 * document with a highlighted citation and a selection, and the chat) or the report editor. Decorative: it is hidden
 * from assistive tech and cannot be focused.
 */
export function AppMockup({ view }: { readonly view: MockupView }) {
	return (
		<div className='flex bg-background text-foreground' style={{ width: MOCKUP_WIDTH, height: MOCKUP_HEIGHT }}>
			<SidebarMock view={view} />
			{view === 'chat' ? (
				<div className='relative flex min-w-0 flex-1 bg-background'>
					<DocumentsPanelMock />
					{/* The resizable handle between the panels. */}
					<div className='relative flex w-px shrink-0 items-center justify-center bg-border'>
						<div className='z-10 flex h-6 w-1 shrink-0 rounded-lg bg-border' />
					</div>
					<ChatPanelMock />
				</div>
			) : (
				<ReportViewMock />
			)}
		</div>
	);
}
