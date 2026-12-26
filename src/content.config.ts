import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    shortTitle: z.string().optional(),
    preview: z.string().optional(),
    summary: z.string(),
    category: z.enum([
      'Wireless & AI',
      'Optics & Photonics',
      'Embedded & Edge AI',
      'Deep Learning & CV',
    ]),
    status: z.enum(['Ongoing', 'Submitted Paper', 'Completed', 'Graduation Project']),
    date: z.string(),
    order: z.number(),
    featured: z.boolean().default(false),
    visibility: z.enum(['public', 'private', 'hardware']),
    repoUrl: z.string().url().optional(),
    secondaryRepoUrl: z.string().url().optional(),
    secondaryRepoLabel: z.string().optional(),
    reportUrl: z.string().url().optional(),
    reportLabel: z.string().optional(),
    bibtex: z.string().optional(),
    liveVisualizerSlug: z.string().optional(),
    tags: z.array(z.string()),
    metrics: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
        })
      )
      .default([]),
    coverImage: z.string().optional(),
    coverAlt: z.string().optional(),
    coverCaption: z.string().optional(),
    role: z.string().optional(),
    advisor: z.string().optional(),
  }),
});

export const collections = { projects };
