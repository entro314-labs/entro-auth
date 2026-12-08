import { unstable_cache } from "next/cache";
import * as z from "zod";
import staticContributors from "./contributors-data.json";

export interface CommunityStats {
	npmDownloads: number;
	npmWeeklyHistory: number[];
	githubStars: number;
	contributors: number;
}

export interface ContributorInfo {
	login: string;
	avatar_url: string;
	html_url: string;
}

export function getContributors(): ContributorInfo[] {
	return staticContributors as ContributorInfo[];
}

const staticContributorsCount = staticContributors.length;

const npmPointSchema = z.object({ downloads: z.number() });
const npmRangeSchema = z.object({
	downloads: z.array(z.object({ day: z.string(), downloads: z.number() })),
});
const githubRepoSchema = z.object({ stargazers_count: z.number() });

// Fetch NPM download stats for the last week
async function fetchNpmDownloads(): Promise<number> {
	try {
		const response = await fetch(
			"https://api.npmjs.org/downloads/point/last-week/@entro314labs/entro-auth",
			{ next: { revalidate: 3600 } }, // Cache for 1 hour
		);

		if (!response.ok) {
			console.error("Failed to fetch NPM downloads:", response.status);
			return 0;
		}

		const data = npmPointSchema.safeParse(await response.json());
		if (!data.success) {
			console.error("Unexpected NPM downloads response:", data.error.message);
			return 0;
		}
		return data.data.downloads;
	} catch (error) {
		console.error("Error fetching NPM downloads:", error);
		return 0;
	}
}

// Fetch NPM weekly download history (last 6 months, aggregated by week)
async function fetchNpmWeeklyHistory(): Promise<number[]> {
	try {
		const end = new Date();
		const start = new Date();
		start.setMonth(start.getMonth() - 6);
		const fmt = (d: Date) => d.toISOString().slice(0, 10);
		const response = await fetch(
			`https://api.npmjs.org/downloads/range/${fmt(start)}:${fmt(end)}/@entro314labs/entro-auth`,
			{ next: { revalidate: 3600 } },
		);
		if (!response.ok) return [];
		const data = npmRangeSchema.safeParse(await response.json());
		if (!data.success) {
			console.error("Unexpected NPM download history:", data.error.message);
			return [];
		}
		const downloads = data.data.downloads;
		// Aggregate daily into weekly buckets
		const weeks: number[] = [];
		for (let i = 0; i < downloads.length; i += 7) {
			const week = downloads.slice(i, i + 7);
			weeks.push(week.reduce((sum, d) => sum + d.downloads, 0));
		}
		return weeks;
	} catch {
		return [];
	}
}

// Shared headers for GitHub API requests
const githubHeaders = {
	Accept: "application/vnd.github.v3+json",
	...(process.env.GITHUB_TOKEN && {
		Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
	}),
};

// Fetch the repository's star count. The contributor count is the static list
// of people who committed after the fork: GitHub's contributor count for the
// repository includes everyone in upstream's history.
async function fetchGitHubStats(): Promise<{
	stars: number;
	contributors: number;
}> {
	try {
		const repoResponse = await fetch(
			"https://api.github.com/repos/entro314-labs/entro-auth",
			{
				next: { revalidate: 3600 },
				headers: githubHeaders,
			},
		);

		let stars = 0;
		if (repoResponse.ok) {
			const data = githubRepoSchema.safeParse(await repoResponse.json());
			if (data.success) stars = data.data.stargazers_count;
			else
				console.error("Unexpected GitHub repo response:", data.error.message);
		} else {
			console.error("Failed to fetch GitHub repo stats:", repoResponse.status);
		}

		return { stars, contributors: staticContributorsCount };
	} catch (error) {
		console.error("Error fetching GitHub stats:", error);
		return { stars: 0, contributors: staticContributorsCount };
	}
}

// Cached function to get all community stats
export const getCommunityStats = unstable_cache(
	async (): Promise<CommunityStats> => {
		const [npmDownloads, npmWeeklyHistory, githubStats] = await Promise.all([
			fetchNpmDownloads(),
			fetchNpmWeeklyHistory(),
			fetchGitHubStats(),
		]);

		return {
			npmDownloads,
			npmWeeklyHistory,
			githubStars: githubStats.stars,
			contributors: githubStats.contributors,
		};
	},
	["community-stats"],
	{
		revalidate: 3600, // Revalidate every hour
		tags: ["community-stats"],
	},
);
