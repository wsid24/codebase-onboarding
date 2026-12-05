"""Test fixture: functions whose cyclomatic complexity (CC) was worked out by hand."""
import os
import json as js
from collections import OrderedDict, defaultdict
from . import utils
from .utils import helper
from ..outside import thing

LIMIT = 10 if os.name == "nt" else 20  # top-level decision -> module complexity 2


def simple():  # CC 1
    return 1


def branches(a, b):  # CC 4 = 1 + if + elif + `and`
    if a and b:
        return 1
    elif a:
        return 2
    return 3


def loops(items):  # CC 6 = 1 + for + for-else + while + comprehension for + comprehension if
    for x in items:
        pass
    else:
        pass
    while items:
        items.pop()
    return [i for i in items if i]


def errors(path):  # CC 4 = 1 + except + except + try-else
    try:
        open(path)
    except OSError:
        return None
    except ValueError:
        return None
    else:
        return True


def outer(flag):  # CC 2 = 1 + if   (inner is measured on its own)
    def inner(x):  # CC 3 = 1 + assert + conditional expression
        assert x
        return x if x else None

    if flag:
        return inner
    return None


class Processor:
    def run(self, value):  # CC 3 = 1 + case 1 + case 2   (`case _` is the catch-all)
        match value:
            case 1:
                return "one"
            case 2:
                return "two"
            case _:
                return "other"

    async def fetch(self, urls):  # CC 4 = 1 + async for + two `or`s
        async for u in urls:
            pass
        return urls or None or []
