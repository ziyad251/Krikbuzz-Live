import { UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash: string;
  role?: UserRole;
}

export const userRepository = {
  findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  },

  findById(id: string) {
    return prisma.user.findUnique({ where: { id } });
  },

  create(input: CreateUserInput) {
    return prisma.user.create({ data: input });
  }
};
