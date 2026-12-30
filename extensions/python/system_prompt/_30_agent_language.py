from agent import LoopData
from helpers import plugins
from helpers.extension import Extension


class AgentLanguage(Extension):
    """Ask the agent to talk in the chosen language; by default the prompt stays as it is."""

    async def execute(self, system_prompt: list[str] = [], loop_data: LoopData = LoopData(), **kwargs):
        if not self.agent:
            return
        config = plugins.get_plugin_config("languages", agent=self.agent) or {}
        if language := config.get("agent_language"):
            system_prompt.append(self.agent.read_prompt("agent.system.language.md", language=language))
