from .nodes import ComfyUIH3Bridge

NODE_CLASS_MAPPINGS = {"ComfyUIH3Bridge": ComfyUIH3Bridge}
NODE_DISPLAY_NAME_MAPPINGS = {"ComfyUIH3Bridge": "ComfyUI-H3-Bridge"}
WEB_DIRECTORY = "./web"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
