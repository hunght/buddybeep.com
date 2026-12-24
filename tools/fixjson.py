# read JSON file at src/assets/prompts.fr.json
# and convert it to a dictionary key-value pair key is the agentId and value is the prompt
#

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# File paths
json_file_path = ROOT / 'src' / 'assets' / 'prompts.fr.json'
#  example of the json file [   {
    #     "agentId": "historian",
    #     "name": "Historian"
    # },]
# Initialize an empty dictionary to hold the converted data
data = {}

with open(json_file_path, mode='r', encoding='utf-8') as jsonfile:
    arr = json.load(jsonfile)
    for row in arr:

        data[row['agentId']] = row['name']

# Write the data to a JSON file
with open(ROOT / 'src' / 'assets' / 'prompts.es.json', mode='w', encoding='utf-8') as jsonfile:
    json.dump(data, jsonfile, indent=4)


