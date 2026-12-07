import { isPrivilegedAdminRole } from "@skillsphere/shared-types";
import {
  aiInsightsQuerySchema,
  aiTutorChatSchema,
  assessmentAssistSchema,
  explainTopicSchema,
  generateQuizDraftSchema,
  generateRoadmapSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import type { AiService } from "./ai.service.js";

export class AiController {
  constructor(private readonly aiService: AiService) {}

  public getQuota = async (req: Request, res: Response): Promise<void> => {
    const quota = await this.aiService.getQuotaSummary(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "AI quota summary retrieved",
      data: { quota },
    });
  };

  public tutorChat = async (req: Request, res: Response): Promise<void> => {
    const input = aiTutorChatSchema.parse(req.body);
    const result = await this.aiService.tutorChat(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "AI tutor response generated",
      data: result,
    });
  };

  public generateRoadmap = async (req: Request, res: Response): Promise<void> => {
    const input = generateRoadmapSchema.parse(req.body);
    const plan = await this.aiService.generateRoadmap(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Personalized learning roadmap generated",
      data: { plan },
    });
  };

  public listMyRoadmaps = async (req: Request, res: Response): Promise<void> => {
    const plans = await this.aiService.listMyRoadmaps(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Learning plans retrieved",
      data: { plans },
    });
  };

  public explainTopic = async (req: Request, res: Response): Promise<void> => {
    const input = explainTopicSchema.parse(req.body);
    const explanation = await this.aiService.explainTopic(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Topic explanation generated",
      data: { explanation },
    });
  };

  public assessmentAssist = async (req: Request, res: Response): Promise<void> => {
    const input = assessmentAssistSchema.parse(req.body);
    const assist = await this.aiService.assessmentAssist(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Assessment guidance generated",
      data: { assist },
    });
  };

  public getRecommendations = async (req: Request, res: Response): Promise<void> => {
    const result = await this.aiService.getRecommendations(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course recommendations generated",
      data: result,
    });
  };

  public getInsights = async (req: Request, res: Response): Promise<void> => {
    const query = aiInsightsQuerySchema.parse(req.query);
    const insights = await this.aiService.getInsights(req.auth!.userId, query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Learning insights retrieved",
      data: { insights },
    });
  };

  public generateQuizDraft = async (req: Request, res: Response): Promise<void> => {
    const input = generateQuizDraftSchema.parse(req.body);
    const draft = await this.aiService.generateQuizDraft(req.auth!.userId, input, {
      allowAdmin: isPrivilegedAdminRole(req.auth!.adminRole),
    });
    sendSuccess(res, {
      statusCode: 200,
      message: "AI quiz draft generated",
      data: { draft },
    });
  };
}
