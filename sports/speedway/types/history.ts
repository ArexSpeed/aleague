import { z } from "zod";

import { riderSchema } from "../data/schema";
import { seasonHistorySchema } from "./club-history";
import { leagueTeamSchema } from "./league";
import type { RiderSeasonFile } from "./rider-profile";

/** Shapes of the History of a finished season (repo files of season 1, database for later ones). */

/** Numbers of a league table row, also of the Nation League and Junior. */
export const leagueStatsSchema = leagueTeamSchema.pick({
  games: true,
  pointsPlus: true,
  pointsMinus: true,
  bilans: true,
  won: true,
  draw: true,
  lose: true,
  bonus: true,
  points: true,
  home: true,
  away: true,
  matches: true,
});

export const leagueHistorySchema = z.object({
  seasonId: z.string(),
  clubs: z.record(
    z.string(),
    z.object({
      name: z.string(),
      subName: z.string(),
      short: z.string(),
      color: z.string(),
      icon: z.string(),
    }),
  ),
  leagues: z.record(
    z.string(),
    z.object({
      tables: z.array(
        z.object({
          id: z.string(),
          title: z.string().nullable(),
          rows: z.array(
            z.object({
              pos: z.number(),
              clubId: z.string(),
              zone: z.enum(["promotion", "relegation", "none"]),
              stats: leagueStatsSchema,
            }),
          ),
        }),
      ),
      fixtures: z.array(
        z.object({
          id: z.string(),
          matchday: z.number(),
          homeId: z.string(),
          awayId: z.string(),
          homeScore: z.number(),
          awayScore: z.number(),
        }),
      ),
    }),
  ),
});

export const competitionsHistorySchema = z.object({
  seasonId: z.string(),
  clubs: z.record(
    z.string(),
    z.object({
      name: z.string(),
      subName: z.string(),
      short: z.string(),
      color: z.string(),
      icon: z.string(),
    }),
  ),
  /** Riders by id as they were at the end of the season, for the individual competitions. */
  riders: z
    .record(
      z.string(),
      z.object({
        name: z.string(),
        age: z.number(),
        nation: z.string().nullable(),
        clubId: z.string(),
        club: z.string(),
      }),
    )
    .default({}),
  /** Nations by code, for the nation competitions. */
  nations: z.record(z.string(), z.object({ name: z.string(), color: z.string() })).default({}),
  competitions: z.record(
    z.string(),
    z.object({
      name: z.string(),
      kind: z.string(),
      /** Who the ids of places, rows and pairs are: club ids or nation codes. */
      scope: z.enum(["club", "nation", "rider"]),
      places: z.array(z.object({ place: z.number(), clubId: z.string() })),
      individualTable: z
        .array(
          z.object({
            pos: z.number(),
            riderId: z.string(),
            points: z.number(),
            wins: z.number(),
            perRound: z.array(z.number().nullable()),
            places: z.array(z.number().nullable()),
          }),
        )
        .optional(),
      stages: z
        .array(
          z.object({
            id: z.string(),
            rows: z.array(
              z.object({ clubId: z.string(), position: z.number(), points: z.number() }),
            ),
          }),
        )
        .optional(),
      table: z
        .array(
          z.object({
            pos: z.number(),
            clubId: z.string(),
            /** Nation Games: group of the row (A / B). */
            group: z.string().optional(),
            stats: leagueStatsSchema.optional(),
            games: z.number(),
            won: z.number(),
            draw: z.number(),
            lose: z.number(),
            pointsPlus: z.number(),
            pointsMinus: z.number(),
            bilans: z.number(),
          }),
        )
        .optional(),
      /** Nation League, Junior and Games groups: every match with its nations and score. */
      fixtures: z
        .array(
          z.object({
            id: z.string(),
            matchday: z.number(),
            homeId: z.string(),
            awayId: z.string(),
            homeScore: z.number(),
            awayScore: z.number(),
          }),
        )
        .default([]),
      rounds: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            pairs: z.array(
              z.object({
                id: z.string(),
                first: z.string().nullable(),
                second: z.string().nullable(),
                score: z.object({ first: z.number(), second: z.number() }).nullable(),
                winner: z.string().nullable(),
                /** Cup and SuperCup: the matches of the pair, in the order they were ridden. */
                legs: z
                  .array(
                    z.object({
                      id: z.string(),
                      homeId: z.string(),
                      awayId: z.string(),
                      homeScore: z.number(),
                      awayScore: z.number(),
                    }),
                  )
                  .default([]),
              }),
            ),
          }),
        )
        .optional(),
    }),
  ),
});

/** `speedway_seasons.history` of a closed season, written by `End season`. */
export const storedHistorySchema = z.object({
  v: z.literal(1),
  club: seasonHistorySchema,
  league: leagueHistorySchema,
  competitions: competitionsHistorySchema,
  riders: z.custom<RiderSeasonFile>((value) => typeof value === "object" && value !== null),
  /** riders.json of the season with the edits of Teams > Riders: who rode, with which skills. */
  roster: z.array(riderSchema),
});

export type StoredHistory = z.infer<typeof storedHistorySchema>;
