import { relations } from 'drizzle-orm';
import { repositories, stars, tags, users } from './schema.js';

export const usersRelations = relations(users, ({ many }) => ({
  repositories: many(repositories),
  stars: many(stars),
}));

export const repositoriesRelations = relations(repositories, ({ one, many }) => ({
  owner: one(users, { fields: [repositories.ownerId], references: [users.id] }),
  tags: many(tags),
  stars: many(stars),
}));

export const tagsRelations = relations(tags, ({ one }) => ({
  repository: one(repositories, { fields: [tags.repositoryId], references: [repositories.id] }),
}));

export const starsRelations = relations(stars, ({ one }) => ({
  user: one(users, { fields: [stars.userId], references: [users.id] }),
  repository: one(repositories, { fields: [stars.repositoryId], references: [repositories.id] }),
}));
