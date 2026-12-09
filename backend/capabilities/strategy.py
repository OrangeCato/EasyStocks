
from pydantic import BaseModel, Field

from backend.capabilities.registry import registry


class ReturnInput(BaseModel):
    initial_value: float = Field(gt=0)
    final_value: float = Field(ge=0)


def calculate_return(
    initial_value: float,
    final_value: float,
):
    absolute_return = (
        final_value - initial_value
    )

    percentage_return = (
        absolute_return / initial_value
    ) * 100

    return {
        "initial_value": initial_value,
        "final_value": final_value,
        "absolute_return": round(
            absolute_return, 8
        ),
        "percentage_return": round(
            percentage_return, 6
        ),
        "sources": [],
    }


registry.register(
    name="calculate_return",
    description=(
        "Calculate the absolute and percentage return "
        "between an initial and final investment value. "
        "Does not account for fees, taxes or cash flows."
    ),
    input_model=ReturnInput,
    handler=calculate_return,
)
