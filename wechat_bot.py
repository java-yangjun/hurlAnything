import requests
import json
import re
import time
import os

# 获取北京天气
def get_beijing_weather():
    url = "https://wttr.in/Beijing?format=%C+%t+%h+%W"
    response = requests.get(url)
    if response.status_code == 200:
        return response.text
    return "无法获取天气信息"

# 格式化天气为可读文本
def format_weather(data):
    parts = data.split('+')
    if len(parts) >= 4:
        condition = parts[0]
        temp = parts[1]
        humidity = parts[2]
        wind = parts[3]
        return f"🌤️ 北京今日天气:\n📍 状况: {condition}\n🌡️ 温度: {temp}\n💧 湿度: {humidity}\n🌬️ 风力: {wind}"
    return data

# 主程序
if __name__ == "__main__":
    print("微信机器人已启动...")
    print("发送 '/weather' 获取北京天气")
    
    # 这里使用简单的命令式交互，实际部署时会接入微信 API
    while True:
        user_input = input().strip().lower()
        if user_input == '/weather':
            weather = get_beijing_weather()
            formatted = format_weather(weather)
            print(f"[Bot] {formatted}")
            # 实际场景中这里会调用微信 API 发送消息
        elif user_input == '/quit':
            print("机器人已关闭")
            break
        else:
            print("请使用 '/weather' 获取北京天气")

