import { Router, type Router as ExpressRouter } from "express";
import { getApiHealth, getDatabaseHealth } from "./health.controller.js";

export const healthRouter: ExpressRouter = Router();

healthRouter.get("/", getApiHealth);
healthRouter.get("/database", getDatabaseHealth);
