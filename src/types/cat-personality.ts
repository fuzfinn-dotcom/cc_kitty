/**
 * /api/cat-personality 接口的请求/响应类型定义
 */

export interface CatPersonalityResponse {
  basic_summary: string;
  visual_observations: string[];
  personality_tags: string[];
  scores: {
    sociability: number;
    activity_level: number;
    curiosity: number;
    expressiveness: number;
    independence: number;
  };
  analysis: string;
  advice: string[];
  fun_line: string;
}
