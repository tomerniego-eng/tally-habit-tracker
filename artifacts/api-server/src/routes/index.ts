import { Router, type IRouter } from "express";
import healthRouter from "./health";
import writingPromptsRouter from "./writingPrompts";
import socialRouter from "./social";

const router: IRouter = Router();

router.use(healthRouter);
router.use(writingPromptsRouter);
router.use(socialRouter);

export default router;
