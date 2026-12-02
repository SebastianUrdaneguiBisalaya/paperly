'use client';

import { type Me, meQuery, USAGE_FEATURES, type Usage, type UsageEvent, usageEventsOf, usageQuery } from '@paperly/client';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Badge } from '@paperly/ui/components/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@paperly/ui/components/card';
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@paperly/ui/components/chart';
import { Progress, ProgressLabel, ProgressValue } from '@paperly/ui/components/progress';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@paperly/ui/components/table';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { createColumnHelper, type PaginationState, rowPaginationFeature, tableFeatures, useTable } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { TablePagination } from '../table-pagination';

/** Events per page; the server's default page size. */
const PAGE_SIZE = 20;

const features = tableFeatures({ rowPaginationFeature });
const helper = createColumnHelper<typeof features, UsageEvent>();

/** The billing section: the plan, the credits of the period, the usage per day and the usage events. */
export function BillingSettings() {
	const { t } = useTranslation();
	const me = useQuery(meQuery());
	const usage = useInfiniteQuery(usageQuery());

	if (me.isPending) return <Skeleton className='h-96 w-full rounded-xl' />;
	if (me.isError) return <p className='text-destructive text-sm'>{t('app.settings.billing.loadFailed')}</p>;

	return (
		<div className='flex flex-col gap-6'>
			{/* With billing off there is no plan or credits: only the usage is shown. */}
			{me.data.plan && me.data.credits ? (
				<div className='grid gap-6 md:grid-cols-2'>
					<PlanCard plan={me.data.plan} />
					<CreditsCard credits={me.data.credits} />
				</div>
			) : null}
			<UsageChartCard usage={usage.data?.pages[0]} />
			<UsageTableCard />
		</div>
	);
}

function PlanCard({ plan }: { readonly plan: NonNullable<Me['plan']> }) {
	const { t } = useTranslation();
	const size = `${Number((plan.maxBytesPerFile / 1024 / 1024).toFixed(1))} MB`;
	return (
		<Card>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					{t('app.settings.billing.plan')}
					<Badge variant='secondary'>{plan.name}</Badge>
				</CardTitle>
				<CardDescription>{t('app.settings.billing.planDescription')}</CardDescription>
			</CardHeader>
			<CardContent>
				<ul className='flex flex-col gap-1 text-sm'>
					<li>{t('app.settings.billing.planLimits.monthlyCredits', { count: plan.monthlyCredits })}</li>
					<li>{t('app.settings.billing.planLimits.workspaces', { count: plan.maxWorkspaces })}</li>
					<li>{t('app.settings.billing.planLimits.documents', { count: plan.maxDocuments })}</li>
					<li>{t('app.settings.billing.planLimits.pages', { count: plan.maxPagesPerDocument })}</li>
					<li>{t('app.settings.billing.planLimits.bytesPerFile', { size })}</li>
				</ul>
			</CardContent>
		</Card>
	);
}

function CreditsCard({ credits }: { readonly credits: NonNullable<Me['credits']> }) {
	const { t } = useTranslation();
	const locale = useLocale();
	const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
	const renews = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(credits.period.end);
	const percent = credits.granted > 0 ? Math.min(100, (credits.used / credits.granted) * 100) : 100;
	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.billing.credits')}</CardTitle>
				<CardDescription>{t('app.settings.billing.renews', { date: renews })}</CardDescription>
			</CardHeader>
			<CardContent className='flex flex-col gap-2'>
				<Progress value={percent}>
					<ProgressLabel>{t('app.settings.billing.creditsLabel')}</ProgressLabel>
					<ProgressValue />
				</Progress>
				<p className='text-muted-foreground text-sm'>
					{t('app.settings.billing.creditsDescription', { granted: number.format(credits.granted), remaining: number.format(credits.remaining), used: number.format(credits.used) })}
				</p>
			</CardContent>
		</Card>
	);
}

/** The credits used per day of the period, stacked by feature. */
function UsageChartCard({ usage }: { readonly usage: Usage | undefined }) {
	const { t } = useTranslation();
	const locale = useLocale();
	const config: ChartConfig = useMemo(
		() => Object.fromEntries(USAGE_FEATURES.map((feature, index) => [feature, { color: `var(--chart-${index + 1})`, label: t(`app.settings.billing.features.${feature}`) }])),
		[t]
	);
	const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const data = usage?.byDay.map(entry => ({ date: day.format(new Date(`${entry.date}T00:00:00Z`)), ...entry.credits })) ?? [];

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.billing.chartTitle')}</CardTitle>
				<CardDescription>{t('app.settings.billing.chartDescription')}</CardDescription>
			</CardHeader>
			<CardContent>
				{usage === undefined ? (
					<Skeleton className='h-64 w-full' />
				) : usage.used === 0 ? (
					<p className='py-8 text-center text-muted-foreground text-sm'>{t('app.settings.billing.noUsage')}</p>
				) : (
					<ChartContainer className='h-64 w-full' config={config}>
						<BarChart data={data}>
							<CartesianGrid vertical={false} />
							<XAxis dataKey='date' tickLine={false} />
							<YAxis tickLine={false} width={40} />
							<ChartTooltip content={<ChartTooltipContent />} />
							<ChartLegend content={<ChartLegendContent />} />
							{USAGE_FEATURES.map(feature => (
								<Bar dataKey={feature} fill={`var(--color-${feature})`} key={feature} stackId='credits' />
							))}
						</BarChart>
					</ChartContainer>
				)}
			</CardContent>
		</Card>
	);
}

/**
 * The usage events, newest first, one server page at a time. The pages come
 * by cursor, so a page is fetched the first time it is shown and kept after.
 */
function UsageTableCard() {
	const { t } = useTranslation();
	const locale = useLocale();
	const usage = useInfiniteQuery(usageQuery());
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
	const pages = usage.data?.pages;
	const data = usageEventsOf(pages, pagination.pageIndex);
	const total = pages?.[0]?.events.total ?? 0;

	const columns = useMemo(() => {
		const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
		const credits = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
		return helper.columns([
			helper.accessor('createdAt', { cell: info => date.format(info.getValue()), header: () => t('app.settings.billing.columns.date') }),
			helper.accessor('feature', { cell: info => t(`app.settings.billing.features.${info.getValue()}`), header: () => t('app.settings.billing.columns.feature') }),
			helper.accessor('credits', { cell: info => credits.format(info.getValue()), header: () => t('app.settings.billing.columns.credits') }),
		]);
	}, [locale, t]);

	const table = useTable({
		columns,
		data,
		features,
		manualPagination: true,
		onPaginationChange: setPagination,
		rowCount: total,
		state: { pagination },
	});

	const goTo = async (pageIndex: number) => {
		// The page after the last loaded one is fetched by its cursor first.
		if (pages && pageIndex >= pages.length) {
			const next = await usage.fetchNextPage();
			if (next.isError) return;
		}
		table.setPageIndex(pageIndex);
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.billing.tableTitle')}</CardTitle>
			</CardHeader>
			<CardContent className='flex flex-col gap-3'>
				{usage.isPending ? (
					<Skeleton className='h-48 w-full' />
				) : usage.isError ? (
					<p className='text-destructive text-sm'>{t('app.settings.billing.loadFailed')}</p>
				) : total === 0 ? (
					<p className='py-4 text-center text-muted-foreground text-sm'>{t('app.settings.billing.noUsage')}</p>
				) : (
					<>
						<Table>
							<TableHeader>
								{table.getHeaderGroups().map(group => (
									<TableRow key={group.id}>
										{group.headers.map(header => (
											<TableHead key={header.id}>{header.isPlaceholder ? null : <table.FlexRender header={header} />}</TableHead>
										))}
									</TableRow>
								))}
							</TableHeader>
							<TableBody>
								{table.getRowModel().rows.map(row => (
									<TableRow key={row.id}>
										{row.getAllCells().map(cell => (
											<TableCell key={cell.id}>
												<table.FlexRender cell={cell} />
											</TableCell>
										))}
									</TableRow>
								))}
							</TableBody>
						</Table>
						<TablePagination
							disabled={usage.isFetchingNextPage}
							onNext={() => void goTo(pagination.pageIndex + 1)}
							onPrevious={() => void goTo(pagination.pageIndex - 1)}
							page={pagination.pageIndex + 1}
							pageCount={table.getPageCount()}
						/>
					</>
				)}
			</CardContent>
		</Card>
	);
}
