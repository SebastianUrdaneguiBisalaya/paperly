'use client';

import { parseAsString, useQueryState } from 'nuqs';

/** The report open in the report panel (`?report=`); `null` hides the panel. */
export function useReportParam() {
	return useQueryState('report', parseAsString);
}
