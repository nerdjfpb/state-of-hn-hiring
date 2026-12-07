/**
 * The saved metric files, imported one by one.
 *
 * An import (not a file read at request time) makes each file part of the build,
 * so a page can be prerendered with its numbers in it and needs no database and
 * no file system when a visitor opens it.
 *
 * This file is written by hand: add a line here when a query is added to db/metrics.
 * A test fails when the list and db/metrics disagree.
 */
import type { Metric, MetricIndex } from "./metric";
import indexFile from "@/data/metrics/index.json";
import aiBuildingBlocks from "@/data/metrics/ai-building-blocks.json";
import aiSignal from "@/data/metrics/ai-signal.json";
import aiSignalProfile from "@/data/metrics/ai-signal-profile.json";
import aiSignalTechnologies from "@/data/metrics/ai-signal-technologies.json";
import aiToolUse from "@/data/metrics/ai-tool-use.json";
import companiesBackAfterAYear from "@/data/metrics/companies-back-after-a-year.json";
import companiesNewAndReturning from "@/data/metrics/companies-new-and-returning.json";
import companyRepeatPosts from "@/data/metrics/company-repeat-posts.json";
import companyTimeline from "@/data/metrics/company-timeline.json";
import experienceAsked from "@/data/metrics/experience-asked.json";
import fundingStage from "@/data/metrics/funding-stage.json";
import howToApply from "@/data/metrics/how-to-apply.json";
import industry from "@/data/metrics/industry.json";
import monthOverMonthCompanies from "@/data/metrics/month-over-month-companies.json";
import monthOverMonthTechnologies from "@/data/metrics/month-over-month-technologies.json";
import monthlyVolume from "@/data/metrics/monthly-volume.json";
import payRangeTops from "@/data/metrics/pay-range-tops.json";
import postLength from "@/data/metrics/post-length.json";
import postWords from "@/data/metrics/post-words.json";
import remoteRegions from "@/data/metrics/remote-regions.json";
import remoteScope from "@/data/metrics/remote-scope.json";
import rolesBackAfterAYear from "@/data/metrics/roles-back-after-a-year.json";
import rolesNewAndCarriedOver from "@/data/metrics/roles-new-and-carried-over.json";
import salaryByCountry from "@/data/metrics/salary-by-country.json";
import salaryByRoleFamily from "@/data/metrics/salary-by-role-family.json";
import salaryByScope from "@/data/metrics/salary-by-scope.json";
import salaryBySeniority from "@/data/metrics/salary-by-seniority.json";
import salaryByTechnology from "@/data/metrics/salary-by-technology.json";
import salaryOverTime from "@/data/metrics/salary-over-time.json";
import salaryTransparency from "@/data/metrics/salary-transparency.json";
import seasonality from "@/data/metrics/seasonality.json";
import seniority from "@/data/metrics/seniority.json";
import skillRoles from "@/data/metrics/skill-roles.json";
import technologyBreadth from "@/data/metrics/technology-breadth.json";
import technologyMomentum from "@/data/metrics/technology-momentum.json";
import technologyPairs from "@/data/metrics/technology-pairs.json";
import technologyPairsByStage from "@/data/metrics/technology-pairs-by-stage.json";
import technologyPartners from "@/data/metrics/technology-partners.json";
import technologyTrend from "@/data/metrics/technology-trend.json";
import threadFill from "@/data/metrics/thread-fill.json";
import threadSizes from "@/data/metrics/thread-sizes.json";
import topCities from "@/data/metrics/top-cities.json";
import topCountries from "@/data/metrics/top-countries.json";
import topTechnologies from "@/data/metrics/top-technologies.json";
import visaSponsorship from "@/data/metrics/visa-sponsorship.json";
import workMode from "@/data/metrics/work-mode.json";
import yearOverYear from "@/data/metrics/year-over-year.json";

/** JSON has no tuple types, so TypeScript reads the rows too loosely. The files are checked when they are written. */
const metric = (file: unknown) => file as Metric;

export const metrics = {
  "ai-building-blocks": metric(aiBuildingBlocks),
  "ai-signal": metric(aiSignal),
  "ai-signal-profile": metric(aiSignalProfile),
  "ai-signal-technologies": metric(aiSignalTechnologies),
  "ai-tool-use": metric(aiToolUse),
  "companies-back-after-a-year": metric(companiesBackAfterAYear),
  "companies-new-and-returning": metric(companiesNewAndReturning),
  "company-repeat-posts": metric(companyRepeatPosts),
  "company-timeline": metric(companyTimeline),
  "experience-asked": metric(experienceAsked),
  "funding-stage": metric(fundingStage),
  "how-to-apply": metric(howToApply),
  "industry": metric(industry),
  "month-over-month-companies": metric(monthOverMonthCompanies),
  "month-over-month-technologies": metric(monthOverMonthTechnologies),
  "monthly-volume": metric(monthlyVolume),
  "pay-range-tops": metric(payRangeTops),
  "post-length": metric(postLength),
  "post-words": metric(postWords),
  "remote-regions": metric(remoteRegions),
  "remote-scope": metric(remoteScope),
  "roles-back-after-a-year": metric(rolesBackAfterAYear),
  "roles-new-and-carried-over": metric(rolesNewAndCarriedOver),
  "salary-by-country": metric(salaryByCountry),
  "salary-by-role-family": metric(salaryByRoleFamily),
  "salary-by-scope": metric(salaryByScope),
  "salary-by-seniority": metric(salaryBySeniority),
  "salary-by-technology": metric(salaryByTechnology),
  "salary-over-time": metric(salaryOverTime),
  "salary-transparency": metric(salaryTransparency),
  "seasonality": metric(seasonality),
  "seniority": metric(seniority),
  "skill-roles": metric(skillRoles),
  "technology-breadth": metric(technologyBreadth),
  "technology-momentum": metric(technologyMomentum),
  "technology-pairs": metric(technologyPairs),
  "technology-pairs-by-stage": metric(technologyPairsByStage),
  "technology-partners": metric(technologyPartners),
  "technology-trend": metric(technologyTrend),
  "thread-fill": metric(threadFill),
  "thread-sizes": metric(threadSizes),
  "top-cities": metric(topCities),
  "top-countries": metric(topCountries),
  "top-technologies": metric(topTechnologies),
  "visa-sponsorship": metric(visaSponsorship),
  "work-mode": metric(workMode),
  "year-over-year": metric(yearOverYear),
} satisfies Record<string, Metric>;

export type MetricId = keyof typeof metrics;

export const metricIndex = indexFile as MetricIndex;
